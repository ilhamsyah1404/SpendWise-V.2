// DATABASE (LocalStorage)
const DB = {
  save(data) { localStorage.setItem('sw_data', JSON.stringify(data)); },
  load() { return JSON.parse(localStorage.getItem('sw_data')) || { user: null, txs: [] }; },
  register(name, email, pass, saldo, budget) {
    const db = this.load();
    if (db.user) return false; // Simpel: 1 user per device
    db.user = { name, email, pass, saldo, budget };
    this.save(db);
    return true;
  },
  login(email, pass) {
    const db = this.load();
    if (db.user && (db.user.email === email || db.user.name === email) && db.user.pass === pass) return true;
    return false;
  },
  addTx(tx) { const db = this.load(); db.txs.push(tx); this.save(db); },
  getAll() { return this.load().txs || []; },
  getUser() { return this.load().user; },
  updateUser(field, val) { const db = this.load(); db.user[field] = val; this.save(db); }
};

let currentTxType = 'out';
let chartInstance = null;

// INIT
window.addEventListener('DOMContentLoaded', () => {
  const user = DB.getUser();
  if (user) { showApp(user); }
});

function switchAuth(mode) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  event.target.classList.add('active');
  document.getElementById('form-login').classList.toggle('hidden', mode !== 'login');
  document.getElementById('form-register').classList.toggle('hidden', mode !== 'register');
}

function handleRegister() {
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const pass = document.getElementById('reg-pass').value;
  const saldo = parseFloat(document.getElementById('reg-saldo').value) || 0;
  const budget = parseFloat(document.getElementById('reg-budget').value) || 0;
  if (!name || !email || !pass) return alert('Isi semua data!');
  DB.register(name, email, pass, saldo, budget);
  showApp(DB.getUser());
}

function handleLogin() {
  const email = document.getElementById('login-email').value.trim();
  const pass = document.getElementById('login-pass').value;
  if (!email || !pass) return alert('Isi email & password!');
  if (DB.login(email, pass)) showApp(DB.getUser());
  else alert('Akun tidak ditemukan. Coba daftar.');
}

function showApp(user) {
  document.getElementById('screen-auth').classList.add('hidden');
  document.getElementById('screen-app').classList.remove('hidden');
  document.getElementById('user-name').textContent = user.name;
  document.getElementById('user-email').textContent = user.email;
  document.getElementById('user-avatar').textContent = user.name[0].toUpperCase();
  renderNav();
  navigate('dashboard');
}

function renderNav() {
  const pages = ['dashboard', 'transaksi', 'laporan', 'ai', 'settings'];
  document.getElementById('nav-menu').innerHTML = pages.map(p =>
    `<div class="nav-item" data-target="${p}" onclick="navigate('${p}')">${p.charAt(0).toUpperCase()+p.slice(1)}</div>`
  ).join('');
}

function navigate(page) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.target === page));
  document.getElementById('page-title').textContent = page.charAt(0).toUpperCase() + page.slice(1);
  renderContent(page);
  if(window.innerWidth < 768) document.getElementById('sidebar').classList.remove('open');
}

function toggleSidebar() { document.getElementById('sidebar').classList.toggle('open'); }
function toggleTheme() {
  const html = document.documentElement;
  html.dataset.theme = html.dataset.theme === 'dark' ? 'light' : 'dark';
}
function logout() { if(confirm('Keluar?')) location.reload(); }

// RENDER PAGES
function renderContent(page) {
  const c = document.getElementById('content');
  const txs = DB.getAll().sort((a,b) => new Date(b.date) - new Date(a.date));
  let totalIn=0, totalOut=0;
  txs.forEach(t => t.type==='in' ? totalIn+=t.amount : totalOut+=t.amount);
  const user = DB.getUser();

  if (page === 'dashboard') {
    const recent = txs.slice(0,5).map(t => `
      <div class="tx-item"><div class="tx-icon">${t.type==='in'?'💰':''}</div>
      <div class="tx-info"><div class="tx-name">${t.category}</div><div class="tx-meta">${t.note||'-'} · ${new Date(t.date).toLocaleDateString()}</div></div>
      <div class="tx-amount ${t.type}">${t.type==='in'?'+':'-'}${fmtRp(t.amount)}</div></div>`).join('');
    c.innerHTML = `
      <div class="stats-grid">
        <div class="card"><div class="stat-label">Saldo</div><div class="stat-value green">${fmtRp(user.saldo)}</div></div>
        <div class="card"><div class="stat-label">Pemasukan</div><div class="stat-value">${fmtRp(totalIn)}</div></div>
        <div class="card"><div class="stat-label">Pengeluaran</div><div class="stat-value red">${fmtRp(totalOut)}</div></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 300px;gap:16px">
        <div class="card"><h4 style="margin-bottom:12px">Transaksi Terbaru</h4>${recent||'<p style="color:var(--muted)">Belum ada.</p>'}</div>
        <div class="card" style="text-align:center"><h4>Budget Harian</h4><div style="font-size:24px;font-weight:800;margin:10px 0">${fmtRp(user.budget)}</div></div>
      </div>`;
    renderChart(txs);
  }
  else if (page === 'transaksi') {
    c.innerHTML = `<div class="card"><div style="display:flex;justify-content:space-between;margin-bottom:16px"><h4>Semua Transaksi</h4><button class="btn-primary" style="width:auto;padding:8px 14px" onclick="openModal()">+ Tambah</button></div>
    ${txs.map(t => `<div class="tx-item"><div class="tx-icon">${t.type==='in'?'💰':'🛒'}</div><div class="tx-info"><div class="tx-name">${t.category}</div><div class="tx-meta">${t.note||'-'} · ${new Date(t.date).toLocaleDateString()}</div></div><div class="tx-amount ${t.type}">${t.type==='in'?'+':'-'}${fmtRp(t.amount)}</div></div>`).join('')||'<p style="color:var(--muted)">Kosong</p>'}</div>`;
  }
  else if (page === 'laporan') {
    const monthTxs = txs.filter(t => new Date(t.date).getMonth() === new Date().getMonth());
    const cats = {}; monthTxs.filter(t=>t.type==='out').forEach(t => cats[t.category] = (cats[t.category]||0) + t.amount);
    c.innerHTML = `<div class="card"><h4 style="margin-bottom:16px">Analisis Kategori Bulan Ini</h4>
    ${Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([cat,amt])=>`<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border)"><span>${cat}</span><span class="tx-amount out">${fmtRp(amt)}</span></div>`).join('')||'<p style="color:var(--muted)">Belum ada data.</p>'}</div>`;
  }
  else if (page === 'ai') {
    c.innerHTML = `<div class="ai-container"><div class="ai-messages" id="ai-box"><div class="msg ai">Halo ${user.name}! 👋 Tanya: "Analisa", "Tips", atau "Bagaimana kondisi gue?"</div></div>
    <div class="ai-chips" style="display:flex;gap:8px;padding:8px 16px;background:var(--card);border-top:1px solid var(--border)">
      <button class="btn-ghost" onclick="quickAI('Analisa')">📊 Analisa</button>
      <button class="btn-ghost" onclick="quickAI('Tips')">💡 Tips</button>
    </div>
    <div class="ai-input"><input type="text" id="ai-inp" placeholder="Tanya AI..." onkeypress="if(event.key==='Enter') sendAI()"><button onclick="sendAI()">Kirim</button></div></div>`;
  }
  else if (page === 'settings') {
    c.innerHTML = `<div class="card"><h4>Pengaturan</h4><p style="margin-top:8px;color:var(--muted)">Email: ${user.email}</p><p style="color:var(--muted)">Budget: ${fmtRp(user.budget)}</p>
    <button class="btn-ghost" style="margin-top:16px;color:var(--danger)" onclick="if(confirm('Reset semua data?')){localStorage.clear();location.reload();}">⚠️ Reset Aplikasi</button></div>`;
  }
}

// CHART
function renderChart(txs) {
  const ctx = document.getElementById('chart-kategori');
  if (!ctx) return;
  const cats = {}; txs.filter(t=>t.type==='out').forEach(t => cats[t.category] = (cats[t.category]||0) + t.amount);
  if (chartInstance) chartInstance.destroy();
  chartInstance = new Chart(ctx.getContext('2d'), {
    type: 'doughnut',
    data: { labels: Object.keys(cats), datasets: [{ data: Object.values(cats), backgroundColor: ['#00e5a0','#3b82f6','#f59e0b','#ef4444','#8b5cf6'] }] },
    options: { responsive: true, plugins: { legend: { position: 'right' } } }
  });
}

// MODAL & TX
function openModal() { document.getElementById('modal').classList.remove('hidden'); setTxType('out'); }
function closeModal() { document.getElementById('modal').classList.add('hidden'); }
function setTxType(t) { currentTxType=t; document.getElementById('btn-out').classList.toggle('active',t==='out'); document.getElementById('btn-in').classList.toggle('active',t==='in'); }
function saveTx() {
  const amt = parseFloat(document.getElementById('tx-amt').value);
  const cat = document.getElementById('tx-cat').value || 'Lainnya';
  const note = document.getElementById('tx-note').value;
  if (!amt) return alert('Isi nominal!');
  DB.addTx({ type: currentTxType, amount: amt, category: cat, note, date: new Date().toISOString() });
  const user = DB.getUser();
  user.saldo += currentTxType==='in' ? amt : -amt;
  DB.updateUser('saldo', user.saldo);
  closeModal(); document.getElementById('tx-amt').value=''; document.getElementById('tx-cat').value='';
  renderContent(document.querySelector('.nav-item.active').dataset.target);
}

function fmtRp(n) { return 'Rp '+new Intl.NumberFormat('id-ID').format(n); }