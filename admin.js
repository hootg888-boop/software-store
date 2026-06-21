// ===== AUTH CHECK - must be admin =====
if (!isLoggedIn()) window.location.href = '/';

const user = getUser();
if (!user || user.role !== 'admin') {
  window.location.href = '/dashboard.html';
}

let allProducts = [];
let allTopups = [];
let allUsers = [];
let productCategoryEdited = false;

const categoryRules = [
  {
    category: 'office',
    words: ['office', 'word', 'excel', 'powerpoint', 'account', 'invoice', 'pos', 'stock', 'บัญชี', 'ออฟฟิศ', 'เอกสาร', 'ขาย', 'สต็อก']
  },
  {
    category: 'design',
    words: ['design', 'photo', 'photoshop', 'illustrator', 'premiere', 'video', 'editor', 'graphic', 'canva', 'แต่งรูป', 'ตัดต่อ', 'กราฟิก', 'ออกแบบ']
  },
  {
    category: 'utility',
    words: ['tool', 'tools', 'utility', 'cleaner', 'driver', 'zip', 'rar', 'vpn', 'backup', 'repair', 'windows', 'เครื่องมือ', 'ไดรเวอร์', 'ล้างเครื่อง', 'สำรอง']
  }
];

function inferCategoryFromText(text) {
  const source = (text || '').toLowerCase();
  for (const rule of categoryRules) {
    if (rule.words.some(word => source.includes(word.toLowerCase()))) {
      return rule.category;
    }
  }
  return 'general';
}

function updateSuggestedCategory() {
  if (productCategoryEdited) return;
  const name = document.getElementById('prodName')?.value || '';
  const file = document.getElementById('prodFile')?.files?.[0]?.name || '';
  const suggested = inferCategoryFromText(`${name} ${file}`);
  document.getElementById('prodCategory').value = suggested;
}

// ===== INITIALIZE =====
async function init() {
  updateAdminUI();
  try {
    await Promise.all([loadStats(), loadProducts(), loadTopups(), loadUsers()]);
  } catch (err) {
    if (err.message.includes('Unauthorized') || err.message.includes('Invalid')) {
      logout();
    }
    showToast(err.message, 'error');
  }
}

// ===== UPDATE ADMIN UI =====
function updateAdminUI() {
  document.getElementById('adminName').textContent = user.displayName || user.username;
  document.getElementById('adminAvatar').textContent = (user.displayName || user.username)[0].toUpperCase();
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
  if (sectionName === 'admin-home') loadStats();
  if (sectionName === 'admin-products') loadProducts();
  if (sectionName === 'admin-topups') loadTopups();
  if (sectionName === 'admin-users') loadUsers();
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

// ===== STATS =====
async function loadStats() {
  try {
    const data = await api('/api/admin/stats');
    document.getElementById('statUsers').textContent = data.totalUsers;
    document.getElementById('statProducts').textContent = data.totalProducts;
    document.getElementById('statRevenue').textContent = formatCurrency(data.totalRevenue);
    document.getElementById('statTopups').textContent = formatCurrency(data.totalTopups);
  } catch (err) {
    showToast('Could not load stats', 'error');
  }
}

// ===== PRODUCT MANAGEMENT =====
async function loadProducts() {
  try {
    const data = await api('/api/products');
    allProducts = data.products;
    renderProducts();
  } catch (err) {
    showToast('Could not load products', 'error');
  }
}

function renderProducts() {
  const container = document.getElementById('productList');
  if (allProducts.length === 0) {
    container.innerHTML = `
      <div class="glass-card" style="text-align:center;padding:48px">
        <div style="font-size:64px;margin-bottom:16px">Box</div>
        <p style="color:#7a7a95">No products yet. Add a program to get started.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="glass-card" style="overflow-x:auto">
      <table class="admin-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Description</th>
            <th>Price</th>
            <th>Category</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${allProducts.map(p => `
            <tr>
              <td style="font-weight:600">${escapeHtml(p.name)}</td>
              <td style="color:#7a7a95;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(p.description || '-')}</td>
              <td style="color:#ff6b00;font-weight:600">${formatCurrency(p.price)}</td>
              <td><span class="badge badge-pending">${getCategoryLabel(p.category)}</span></td>
              <td>
                <div style="display:flex;gap:8px">
                  <button class="btn btn-secondary btn-sm" onclick="openEditProductModal('${p.id}')">Edit</button>
                  <button class="btn btn-danger btn-sm" onclick="deleteProduct('${p.id}')">Delete</button>
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function getCategoryLabel(category) {
  const labels = {
    general: 'General',
    office: 'Office',
    design: 'Design',
    utility: 'Utility',
    other: 'Other'
  };
  return labels[category] || category || 'General';
}

// Add Product Modal
function openAddProductModal() {
  document.getElementById('addProductForm').reset();
  document.getElementById('prodFileName').textContent = '';
  productCategoryEdited = false;
  updateSuggestedCategory();
  document.getElementById('addProductModal').classList.add('active');
}

function closeAddProductModal() {
  document.getElementById('addProductModal').classList.remove('active');
}

// Click outside modal to close
document.getElementById('addProductModal').addEventListener('click', (e) => {
  if (e.target.id === 'addProductModal') closeAddProductModal();
});

// File name display for add product
document.getElementById('prodFile').addEventListener('change', (e) => {
  const fileName = e.target.files[0] ? e.target.files[0].name : '';
  document.getElementById('prodFileName').textContent = fileName;
  updateSuggestedCategory();
});

document.getElementById('prodName').addEventListener('input', updateSuggestedCategory);

document.getElementById('prodCategory').addEventListener('change', () => {
  productCategoryEdited = true;
});

// Add product form submit
document.getElementById('addProductForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('addProductBtn');
  btn.disabled = true;
  btn.textContent = 'Adding...';

  try {
    const formData = new FormData();
    formData.append('name', document.getElementById('prodName').value);
    formData.append('description', document.getElementById('prodDesc').value);
    formData.append('price', document.getElementById('prodPrice').value);
    formData.append('category', document.getElementById('prodCategory').value);
    formData.append('file', document.getElementById('prodFile').files[0]);

    await api('/api/admin/products', { method: 'POST', body: formData });
    showToast('Product added', 'success');
    closeAddProductModal();
    await loadProducts();
    await loadStats();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Add Program';
  }
});

// Edit Product Modal
function openEditProductModal(productId) {
  const product = allProducts.find(p => p.id === productId);
  if (!product) return;

  document.getElementById('editProdId').value = product.id;
  document.getElementById('editProdName').value = product.name;
  document.getElementById('editProdDesc').value = product.description || '';
  document.getElementById('editProdPrice').value = product.price;
  document.getElementById('editProdCategory').value = product.category || 'general';
  document.getElementById('editProductModal').classList.add('active');
}

function closeEditProductModal() {
  document.getElementById('editProductModal').classList.remove('active');
}

document.getElementById('editProductModal').addEventListener('click', (e) => {
  if (e.target.id === 'editProductModal') closeEditProductModal();
});

// Edit product form submit
document.getElementById('editProductForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('editProdId').value;
  const submitBtn = e.target.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Saving...';

  try {
    await api(`/api/admin/products/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: document.getElementById('editProdName').value,
        description: document.getElementById('editProdDesc').value,
        price: Number(document.getElementById('editProdPrice').value),
        category: document.getElementById('editProdCategory').value
      })
    });
    showToast('Product saved', 'success');
    closeEditProductModal();
    await loadProducts();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Save changes';
  }
});

// Delete product
async function deleteProduct(id) {
  if (!confirm('Delete this product? This cannot be undone.')) return;

  try {
    await api(`/api/admin/products/${id}`, { method: 'DELETE' });
    showToast('Product deleted', 'success');
    await loadProducts();
    await loadStats();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ===== TOPUP MANAGEMENT =====
async function loadTopups() {
  try {
    const data = await api('/api/admin/topups');
    allTopups = data.topups;
    renderTopups();
  } catch (err) {
    showToast('Could not load topups', 'error');
  }
}

function renderTopups() {
  const container = document.getElementById('topupList');
  if (allTopups.length === 0) {
    container.innerHTML = `
      <div class="glass-card" style="text-align:center;padding:48px">
        <div style="font-size:64px;margin-bottom:16px">Slip</div>
        <p style="color:#7a7a95">No topup requests yet.</p>
      </div>
    `;
    return;
  }

  // Separate pending from others
  const pending = allTopups.filter(t => t.status === 'pending');
  const processed = allTopups.filter(t => t.status !== 'pending');

  let html = '';

  if (pending.length > 0) {
    html += `<h3 style="margin-bottom:16px;color:#f0b429">Pending (${pending.length})</h3>`;
    html += pending.map(t => renderTopupCard(t, true)).join('');
  }

  if (processed.length > 0) {
    html += `<h3 style="margin:24px 0 16px;color:#7a7a95">Processed (${processed.length})</h3>`;
    html += processed.map(t => renderTopupCard(t, false)).join('');
  }

  container.innerHTML = html;
}

function renderTopupCard(t, showActions) {
  const statusBadge = getStatusBadge(t.status);
  const slipUrl = t.slipFileName ? `/uploads/slips/${t.slipFileName}` : '';
  const username = t.username || t.userId || 'N/A';

  return `
    <div class="glass-card" style="padding:20px;margin-bottom:12px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px">
        <div style="flex:1;min-width:200px">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
            <span style="font-weight:700;font-size:18px;color:#ff6b00">${formatCurrency(t.amount)}</span>
            ${statusBadge}
          </div>
          <div style="font-size:14px;color:#7a7a95;margin-bottom:4px">User: ${escapeHtml(username)}</div>
          <div style="font-size:13px;color:#7a7a95">Date: ${formatDate(t.createdAt)}</div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          ${slipUrl ? `<button class="btn btn-secondary btn-sm" onclick="viewSlip('${escapeHtml(t.slipFileName)}')">View slip</button>` : '<span style="color:#7a7a95;font-size:13px">No slip</span>'}
          ${showActions ? `
            <button class="btn btn-success btn-sm" onclick="approveTopup('${t.id}')">Approve</button>
            <button class="btn btn-danger btn-sm" onclick="rejectTopup('${t.id}')">Reject</button>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

function getStatusBadge(status) {
  if (status === 'auto_approved' || status === 'approved') {
    return '<span class="badge badge-approved">Approved</span>'; 
  } else if (status === 'rejected') {
    return '<span class="badge badge-rejected">Rejected</span>'; 
  }
  return '<span class="badge badge-pending">Pending</span>'; 
}

async function approveTopup(id) {
  if (!confirm('Approve this topup?')) return;
  try {
    await api(`/api/admin/topup/approve/${id}`, { method: 'POST' });
    showToast('Topup approved', 'success');
    await loadTopups();
    await loadStats();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function rejectTopup(id) {
  if (!confirm('Reject this topup?')) return;
  try {
    await api(`/api/admin/topup/reject/${id}`, { method: 'POST' });
    showToast('Topup rejected', 'info');
    await loadTopups();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Slip Viewer
function viewSlip(filename) {
  const img = document.getElementById('slipViewImg');
  img.src = `/uploads/slips/${filename}`;
  document.getElementById('slipViewModal').classList.add('active');
}

function closeSlipModal() {
  document.getElementById('slipViewModal').classList.remove('active');
}

document.getElementById('slipViewModal').addEventListener('click', (e) => {
  if (e.target.id === 'slipViewModal') closeSlipModal();
});

// ===== USER MANAGEMENT =====
async function loadUsers() {
  try {
    const data = await api('/api/admin/users');
    allUsers = data.users;
    renderUsers();
  } catch (err) {
    showToast('Could not load users', 'error');
  }
}

function renderUsers() {
  const tbody = document.getElementById('userTableBody');
  if (allUsers.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align:center;padding:40px;color:#7a7a95">No users yet</td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = allUsers.map(u => `
    <tr>
      <td style="font-weight:600">${escapeHtml(u.username)}</td>
      <td>${escapeHtml(u.displayName || '-')}</td>
      <td style="color:#ff6b00;font-weight:600">${formatCurrency(u.balance)}</td>
      <td>
        <span class="badge ${u.role === 'admin' ? 'badge-approved' : 'badge-pending'}">
          ${u.role === 'admin' ? 'Admin' : 'User'}
        </span>
      </td>
      <td style="color:#7a7a95">${formatDate(u.createdAt)}</td>
    </tr>
  `).join('');
}

// ===== UTILITY =====
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ===== INIT =====
init();
