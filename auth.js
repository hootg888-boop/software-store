/* ============================================
   ขายโปรแกรมทำงาน - Authentication Logic
   ============================================ */

// Redirect if already logged in
if (isLoggedIn()) {
  const user = getUser();
  if (user && user.role === 'admin') {
    window.location.href = '/admin.html';
  } else {
    window.location.href = '/dashboard.html';
  }
}

// Tab switching
const tabs = document.querySelectorAll('.auth-tab');
tabs.forEach(tab => {
  tab.addEventListener('click', () => {
    tabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const isLogin = tab.dataset.tab === 'login';
    document.getElementById('loginForm').style.display = isLogin ? 'block' : 'none';
    document.getElementById('registerForm').style.display = isLogin ? 'none' : 'block';
  });
});

// Login form
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button[type=submit]');
  btn.disabled = true;
  btn.textContent = 'กำลังเข้าสู่ระบบ...';
  try {
    const data = await api('/api/login', {
      method: 'POST',
      body: {
        username: document.getElementById('loginUsername').value,
        password: document.getElementById('loginPassword').value
      }
    });
    setToken(data.token);
    setUser(data.user);
    showToast('เข้าสู่ระบบสำเร็จ!', 'success');
    setTimeout(() => {
      if (data.user.role === 'admin') {
        window.location.href = '/admin.html';
      } else {
        window.location.href = '/dashboard.html';
      }
    }, 500);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'เข้าสู่ระบบ';
  }
});

// Register form
document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button[type=submit]');
  btn.disabled = true;
  btn.textContent = 'กำลังสมัครสมาชิก...';
  try {
    const data = await api('/api/register', {
      method: 'POST',
      body: {
        displayName: document.getElementById('regDisplayName').value,
        username: document.getElementById('regUsername').value,
        password: document.getElementById('regPassword').value
      }
    });
    setToken(data.token);
    setUser(data.user);
    showToast('สมัครสมาชิกสำเร็จ!', 'success');
    setTimeout(() => window.location.href = '/dashboard.html', 500);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'สมัครสมาชิก';
  }
});

// Google login button
document.getElementById('googleBtn').addEventListener('click', () => {
  showToast('Google Login ต้องตั้งค่า OAuth Client ID ก่อน', 'info');
  // When configured, use:
  // google.accounts.id.initialize({ client_id: 'YOUR_CLIENT_ID', callback: handleGoogleLogin });
  // google.accounts.id.prompt();
});

async function handleGoogleLogin(response) {
  try {
    const data = await api('/api/google-login', {
      method: 'POST',
      body: { credential: response.credential }
    });
    setToken(data.token);
    setUser(data.user);
    showToast('เข้าสู่ระบบด้วย Google สำเร็จ!', 'success');
    setTimeout(() => window.location.href = '/dashboard.html', 500);
  } catch (err) {
    showToast(err.message, 'error');
  }
}
