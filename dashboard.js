// ===== AUTH CHECK =====
if (!isLoggedIn()) window.location.href = '/';

let currentUser = getUser();
let allProducts = [];
let allPurchases = [];

// ===== INITIALIZE =====
async function init() {
  try {
    // Fetch fresh user data
    const userData = await api('/api/me');
    currentUser = userData.user;
    setUser(currentUser);
    updateUserUI();

    // Load data for home page
    await Promise.all([loadProducts(), loadPurchases(), loadTopupHistory()]);
    updateHomeStats();
  } catch (err) {
    if (err.message.includes('Unauthorized') || err.message.includes('Invalid')) {
      logout();
    }
    showToast(err.message, 'error');
  }
}

// ===== UPDATE USER UI =====
function updateUserUI() {
  document.getElementById('userName').textContent = currentUser.displayName || currentUser.username;
  document.getElementById('userAvatar').textContent = (currentUser.displayName || currentUser.username)[0].toUpperCase();
  document.getElementById('userBalance').textContent = formatCurrency(currentUser.balance);
  document.getElementById('homeBalance').textContent = formatCurrency(currentUser.balance);
}

// ===== SIDEBAR NAVIGATION =====
const navItems = document.querySelectorAll('.nav-item[data-section]');
const sections = document.querySelectorAll('.content-section');
const sidebar = document.getElementById('sidebar');
const overlay = document.getElementById('sidebarOverlay');
const hamburger = document.getElementById('hamburgerBtn');

navItems.forEach(item => {
  item.addEventListener('click', () => switchSection(item.dataset.section));
});

function switchSection(sectionName) {
  navItems.forEach(n => n.classList.remove('active'));
  sections.forEach(s => s.classList.remove('active'));

  const targetNav = document.querySelector(`.nav-item[data-section="${sectionName}"]`);
  const targetSection = document.getElementById(`section-${sectionName}`);

  if (targetNav) targetNav.classList.add('active');
  if (targetSection) targetSection.classList.add('active');

  // Close mobile sidebar
  sidebar.classList.remove('active');
  overlay.style.display = 'none';

  // Refresh data when switching sections
  if (sectionName === 'store') loadProducts();
  if (sectionName === 'history') loadPurchases();
  if (sectionName === 'topup') loadTopupHistory();
}

// Mobile hamburger
hamburger.addEventListener('click', () => {
  sidebar.classList.add('active');
  overlay.style.display = 'block';
});
overlay.addEventListener('click', () => {
  sidebar.classList.remove('active');
  overlay.style.display = 'none';
});

// Logout
document.getElementById('logoutBtn').addEventListener('click', () => {
  logout();
});

// ===== HOME STATS =====
function updateHomeStats() {
  document.getElementById('homeProductCount').textContent = allProducts.length;
  document.getElementById('homePurchaseCount').textContent = allPurchases.length;
}

// ===== TOP-UP =====
const slipDropzone = document.getElementById('slipDropzone');
const slipFileInput = document.getElementById('slipFile');
let selectedSlipFile = null;

slipDropzone.addEventListener('click', () => slipFileInput.click());
slipDropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  slipDropzone.classList.add('dragover');
});
slipDropzone.addEventListener('dragleave', () => slipDropzone.classList.remove('dragover'));
slipDropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  slipDropzone.classList.remove('dragover');
  if (e.dataTransfer.files[0]) handleSlipFile(e.dataTransfer.files[0]);
});
slipFileInput.addEventListener('change', (e) => {
  if (e.target.files[0]) handleSlipFile(e.target.files[0]);
});

function handleSlipFile(file) {
  selectedSlipFile = file;
  const preview = document.getElementById('slipPreview');
  const img = document.getElementById('slipPreviewImg');
  const name = document.getElementById('slipFileName');

  if (file.type.startsWith('image/')) {
    img.src = URL.createObjectURL(file);
    img.style.display = 'block';
  } else {
    img.style.display = 'none';
  }
  name.textContent = file.name;
  preview.style.display = 'block';
  slipDropzone.querySelector('.slip-text').textContent = '✅ เลือกไฟล์แล้ว: ' + file.name;
}

document.getElementById('topupForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const amount = document.getElementById('topupAmount').value;
  if (!selectedSlipFile) {
    showToast('กรุณาอัปโหลดสลิปการโอน', 'error');
    return;
  }
  if (!amount || amount <= 0) {
    showToast('กรุณากรอกจำนวนเงิน', 'error');
    return;
  }

  const formData = new FormData();
  formData.append('amount', amount);
  formData.append('slip', selectedSlipFile);

  const btn = document.getElementById('topupSubmitBtn');
  btn.disabled = true;
  btn.textContent = 'กำลังส่ง...';

  try {
    const data = await api('/api/topup', { method: 'POST', body: formData });

    // Show verification modal
    document.getElementById('verifyModal').classList.add('active');
    document.getElementById('verifyTitle').textContent = 'ส่งสลิปสำเร็จ! ⏳';
    document.getElementById('verifyMessage').textContent = 'ระบบส่งข้อมูลสลิปเรียบร้อยแล้ว กรุณารอผู้ดูแลระบบตรวจสอบและอนุมัติ';
    // Hide spinner
    document.querySelector('#verifyModal .spinner').style.display = 'none';

    // Reset form
    document.getElementById('topupForm').reset();
    selectedSlipFile = null;
    document.getElementById('slipPreview').style.display = 'none';
    slipDropzone.querySelector('.slip-text').textContent = 'คลิกหรือลากไฟล์สลิปมาวางที่นี่';

    // Refresh history
    loadTopupHistory();

    // Auto close modal
    setTimeout(() => {
      document.getElementById('verifyModal').classList.remove('active');
      // restore spinner
      document.querySelector('#verifyModal .spinner').style.display = '';
    }, 4000);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'ส่งสลิปเติมเงิน';
  }
});

async function loadTopupHistory() {
  try {
    const data = await api('/api/topup/history');
    const container = document.getElementById('topupHistory');
    if (data.topups.length === 0) {
      container.innerHTML = '<div class="glass-card" style="text-align:center;padding:32px;color:#7a7a95">ยังไม่มีประวัติการเติมเงิน</div>';
      return;
    }
    container.innerHTML = data.topups.map(t => `
      <div class="glass-card" style="padding:16px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center">
        <div>
          <div style="font-weight:600">${formatCurrency(t.amount)}</div>
          <div style="font-size:13px;color:#7a7a95">${formatDate(t.createdAt)}</div>
        </div>
        <span class="badge badge-${t.status === 'auto_approved' || t.status === 'approved' ? 'approved' : t.status === 'rejected' ? 'rejected' : 'pending'}">
          ${t.status === 'auto_approved' || t.status === 'approved' ? '✅ สำเร็จ' : t.status === 'rejected' ? '❌ ถูกปฏิเสธ' : '⏳ รอตรวจสอบ'}
        </span>
      </div>
    `).join('');
  } catch (err) {
    /* ignore */
  }
}

// ===== STORE =====
async function loadProducts() {
  try {
    const data = await api('/api/products');
    allProducts = data.products;
    const grid = document.getElementById('productGrid');
    const noProducts = document.getElementById('noProducts');

    if (allProducts.length === 0) {
      grid.innerHTML = '';
      noProducts.style.display = 'block';
      return;
    }
    noProducts.style.display = 'none';

    // Check what user already purchased
    const purchasedIds = allPurchases.map(p => p.productId);

    grid.innerHTML = allProducts.map(p => `
      <div class="product-card glass-card fade-in">
        <div class="product-image">📦</div>
        <div class="product-info">
          <div class="product-name">${escapeHtml(p.name)}</div>
          <div class="product-desc">${escapeHtml(p.description || 'ไม่มีคำอธิบาย')}</div>
          <div class="product-footer">
            <span class="product-price">${formatCurrency(p.price)}</span>
            ${purchasedIds.includes(p.id)
              ? '<span class="badge badge-success">✅ ซื้อแล้ว</span>'
              : `<button class="btn btn-primary btn-sm" onclick="buyProduct('${p.id}', '${escapeHtml(p.name)}', ${p.price})">ซื้อเลย</button>`
            }
          </div>
        </div>
      </div>
    `).join('');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function buyProduct(productId, productName, price) {
  if (currentUser.balance < price) {
    showToast(`ยอดเงินไม่เพียงพอ ต้องการ ${formatCurrency(price)} แต่มี ${formatCurrency(currentUser.balance)}`, 'error');
    return;
  }

  if (!confirm(`ยืนยันซื้อ "${productName}" ราคา ${formatCurrency(price)} ?`)) return;

  try {
    const data = await api(`/api/purchase/${productId}`, { method: 'POST' });
    currentUser.balance = data.newBalance;
    setUser(currentUser);
    updateUserUI();
    showToast(`ซื้อ "${productName}" สำเร็จ!`, 'success');
    await loadPurchases();
    await loadProducts(); // Refresh to show "purchased" badge
    updateHomeStats();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ===== PURCHASE HISTORY =====
async function loadPurchases() {
  try {
    const data = await api('/api/purchases');
    allPurchases = data.purchases;
    const list = document.getElementById('purchaseList');
    const noPurchases = document.getElementById('noPurchases');

    if (allPurchases.length === 0) {
      list.innerHTML = '';
      noPurchases.style.display = 'block';
      return;
    }
    noPurchases.style.display = 'none';

    list.innerHTML = allPurchases.map(p => `
      <div class="purchase-item glass-card">
        <div class="purchase-info">
          <div class="purchase-name">📦 ${escapeHtml(p.productName)}</div>
          <div class="purchase-date">${formatDate(p.createdAt)}</div>
        </div>
        <div class="purchase-price">${formatCurrency(p.price)}</div>
        <button class="btn btn-secondary btn-sm" onclick="showPurchaseDetail('${p.id}')">รายละเอียด</button>
      </div>
    `).join('');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function showPurchaseDetail(purchaseId) {
  const purchase = allPurchases.find(p => p.id === purchaseId);
  if (!purchase) return;

  const modal = document.getElementById('purchaseModal');
  const body = document.getElementById('purchaseModalBody');

  body.innerHTML = `
    <div style="margin-bottom:20px">
      <div style="font-size:48px;text-align:center;margin-bottom:16px">📦</div>
      <h3 style="text-align:center;margin-bottom:8px">${escapeHtml(purchase.productName)}</h3>
      <p style="text-align:center;color:#7a7a95;font-size:14px">${escapeHtml(purchase.productDescription || '')}</p>
    </div>
    <div class="glass-card" style="padding:16px;margin-bottom:16px">
      <div style="display:flex;justify-content:space-between;margin-bottom:8px">
        <span style="color:#7a7a95">ราคา</span>
        <span style="font-weight:600;color:#ff6b00">${formatCurrency(purchase.price)}</span>
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:8px">
        <span style="color:#7a7a95">วันที่ซื้อ</span>
        <span>${formatDate(purchase.createdAt)}</span>
      </div>
      <div style="display:flex;justify-content:space-between">
        <span style="color:#7a7a95">ไฟล์</span>
        <span>${escapeHtml(purchase.originalFileName || 'N/A')}</span>
      </div>
    </div>
    <a href="/api/download/${purchase.id}" class="btn btn-primary btn-block" style="text-decoration:none;text-align:center">
      ⬇️ ดาวน์โหลดโปรแกรม
    </a>
  `;

  modal.classList.add('active');
}

function closePurchaseModal() {
  document.getElementById('purchaseModal').classList.remove('active');
}

// Click outside modal to close
document.getElementById('purchaseModal').addEventListener('click', (e) => {
  if (e.target.id === 'purchaseModal') closePurchaseModal();
});

// ===== UTILITY =====
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ===== INIT =====
init();
