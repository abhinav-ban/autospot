// ══════════════════════════════════════════════════════════════
//  AutoSpot — Frontend Application
//  Primary accent: #a371f7 (purple)
// ══════════════════════════════════════════════════════════════

const API = 'http://localhost:8080/api';

let currentCarNo     = null;
let currentParkType  = 'new';
let currentAdminPage = 'overview';
let allUsers         = [];

// ══════════════════════════════════════════════════════════════
//  THEME
// ══════════════════════════════════════════════════════════════
function toggleTheme() {
  const html = document.documentElement;
  const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  html.setAttribute('data-theme', next);
  localStorage.setItem('autospot-theme', next);
  updateThemeLabels();
}
function updateThemeLabels() {
  const label = document.documentElement.getAttribute('data-theme') === 'dark' ? 'Dark' : 'Light';
  document.querySelectorAll('.theme-toggle-label').forEach(el => el.textContent = label);
}
// Restore saved theme immediately
(function () {
  const saved = localStorage.getItem('autospot-theme') || 'dark';
  document.documentElement.setAttribute('data-theme', saved);
})();

// ══════════════════════════════════════════════════════════════
//  NAVIGATION
// ══════════════════════════════════════════════════════════════
function goTo(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  window.scrollTo(0, 0);
  updateThemeLabels();
}

// ══════════════════════════════════════════════════════════════
//  LOADER
// ══════════════════════════════════════════════════════════════
function showLoader(msg = 'Processing') {
  document.getElementById('loaderText').textContent = msg;
  document.getElementById('loader').classList.add('active');
}
function hideLoader() {
  document.getElementById('loader').classList.remove('active');
}

// ══════════════════════════════════════════════════════════════
//  TOASTS
// ══════════════════════════════════════════════════════════════
function toast(msg, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  document.getElementById('toastContainer').appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

// ══════════════════════════════════════════════════════════════
//  API HELPER
// ══════════════════════════════════════════════════════════════
async function api(method, path, body) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(API + path, opts);
  return res.json();
}

// ══════════════════════════════════════════════════════════════
//  LOGIN
// ══════════════════════════════════════════════════════════════
function setTab(mode, btn) {
  document.querySelectorAll('#loginTabs button').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('userFields').style.display  = mode === 'user'  ? 'block' : 'none';
  document.getElementById('adminFields').style.display = mode === 'admin' ? 'block' : 'none';
}

function userLogin() {
  const carNo = document.getElementById('loginCarNo').value.trim().toUpperCase();
  if (!carNo) { toast('Please enter your vehicle registration number', 'error'); return; }
  currentCarNo = carNo;
  document.getElementById('choiceTitle').textContent = 'How can we help?';
  document.getElementById('choiceSub').textContent   = 'Vehicle: ' + carNo;
  goTo('screen-choice');
}

async function adminLogin() {
  const u = document.getElementById('adminUser').value.trim();
  const p = document.getElementById('adminPass').value.trim();
  if (!u || !p) { toast('Please enter username and password', 'error'); return; }
  showLoader('Authenticating');
  try {
    const r = await api('POST', '/auth/login', { username: u, password: p });
    hideLoader();
    if (!r.ok) { toast(r.msg || 'Invalid credentials', 'error'); return; }
    document.getElementById('sidebarUserName').textContent = u;
    document.getElementById('sidebarAvatar').textContent   = u[0].toUpperCase();
    goTo('screen-admin');
    loadAdminDashboard();
    toast('Signed in successfully', 'success');
  } catch (e) {
    hideLoader();
    toast('Cannot connect to server. Ensure the backend is running.', 'error');
  }
}

// ══════════════════════════════════════════════════════════════
//  MAP BACK
// ══════════════════════════════════════════════════════════════
function confirmBackToLogin() {
  if (confirm('Return to the login page?')) goTo('screen-login');
}

// ══════════════════════════════════════════════════════════════
//  PARK FLOW
// ══════════════════════════════════════════════════════════════
function setParkType(type) {
  currentParkType = type;
  document.getElementById('btnNew').classList.toggle('active', type === 'new');
  document.getElementById('btnOld').classList.toggle('active', type === 'old');
  document.getElementById('newForm').style.display = type === 'new' ? 'block' : 'none';
  document.getElementById('oldForm').style.display = type === 'old' ? 'block' : 'none';
  if (currentCarNo && type === 'old') document.getElementById('pCarNoOld').value = currentCarNo;
  if (currentCarNo && type === 'new') document.getElementById('pCarNo').value    = currentCarNo;
}

function resetParkFlow() {
  document.getElementById('parkStep1').style.display = 'block';
  document.getElementById('parkStep2').style.display = 'none';
  document.getElementById('pName').value     = '';
  document.getElementById('pMobile').value   = '';
  document.getElementById('pCarNo').value    = currentCarNo || '';
  document.getElementById('pCarNoOld').value = currentCarNo || '';
  document.getElementById('pSaved').checked   = false;
  document.getElementById('pPremium').checked = false;
  setParkType('new');
}

async function registerAndPark() {
  const name      = document.getElementById('pName').value.trim();
  const mobile    = document.getElementById('pMobile').value.trim();
  const carNo     = document.getElementById('pCarNo').value.trim().toUpperCase();
  const isPremium = document.getElementById('pPremium').checked;
  if (!name || !mobile || !carNo) { toast('Please fill in all required fields', 'error'); return; }
  if (!/^\d{10}$/.test(mobile)) { toast('Enter a valid 10-digit mobile number', 'error'); return; }
  showLoader('Assigning slot');
  try {
    const r = await api('POST', '/user/register', { name, mobile, carNo, isPremium });
    hideLoader();
    if (!r.ok) { toast(r.msg || 'Registration failed', 'error'); return; }
    currentCarNo = carNo;
    showParkSuccess(r.data);
  } catch (e) { hideLoader(); toast('Server error: ' + e.message, 'error'); }
}

async function returningCheckin() {
  const carNo = document.getElementById('pCarNoOld').value.trim().toUpperCase();
  if (!carNo) { toast('Please enter your vehicle registration', 'error'); return; }
  showLoader('Checking in');
  try {
    const r = await api('POST', '/user/checkin', { carNo });
    hideLoader();
    if (!r.ok) { toast(r.msg || 'Check-in failed', 'error'); return; }
    currentCarNo = carNo;
    showParkSuccess(r.data);
  } catch (e) { hideLoader(); toast('Server error: ' + e.message, 'error'); }
}

function showParkSuccess(data) {
  document.getElementById('parkStep1').style.display = 'none';
  document.getElementById('parkStep2').style.display = 'block';
  document.getElementById('assignedSlot').textContent =
    'P' + String(data.session.slot).padStart(2, '0');
  const user      = data.user;
  const isSaved   = user.isSaved   || user.saved;
  const isPremium = user.isPremium || user.premium;
  document.getElementById('parkSuccessInfo').innerHTML = `
    <div class="detail-row"><span class="detail-key">Name</span><span class="detail-val">${user.name}</span></div>
    <div class="detail-row"><span class="detail-key">Vehicle</span><span class="detail-val">${user.carNo}</span></div>
    <div class="detail-row"><span class="detail-key">Mobile</span><span class="detail-val">${user.mobile}</span></div>
    <div class="detail-row"><span class="detail-key">Entry Time</span><span class="detail-val">${data.session.entryTime || 'Just now'}</span></div>
    <div class="detail-row"><span class="detail-key">Status</span><span class="detail-val">
      ${isPremium ? '<span class="badge badge-premium">Premium</span>'
                  : isSaved ? '<span class="badge badge-success">Saved</span>'
                            : '<span class="badge badge-neutral">Standard</span>'}
    </span></div>`;
  toast('Slot assigned successfully', 'success');
}

// ══════════════════════════════════════════════════════════════
//  CHECKOUT / RECEIPT
// ══════════════════════════════════════════════════════════════
function resetReceiptFlow() {
  document.getElementById('receiptStep1').style.display = 'block';
  document.getElementById('receiptStep2').style.display = 'none';
  document.getElementById('rcCarNo').value       = currentCarNo || '';
  document.getElementById('rcMarkSaved').checked = false;
}

async function doCheckout() {
  const carNo     = document.getElementById('rcCarNo').value.trim().toUpperCase();
  const markSaved = document.getElementById('rcMarkSaved').checked;
  if (!carNo) { toast('Please enter your vehicle registration', 'error'); return; }
  showLoader('Calculating fare');
  try {
    const r = await api('POST', '/user/checkout', { carNo, markAsSaved: markSaved });
    hideLoader();
    if (!r.ok) { toast(r.msg || 'Checkout failed', 'error'); return; }
    renderReceipt(r.data);
    document.getElementById('receiptStep1').style.display = 'none';
    document.getElementById('receiptStep2').style.display = 'block';
    toast('Checkout successful', 'success');
  } catch (e) { hideLoader(); toast('Server error: ' + e.message, 'error'); }
}

function renderReceipt(d) {
  const now       = new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  const isPremium = d.isPremium || false;
  document.getElementById('receiptOutput').innerHTML = `
    <div class="receipt-wrapper">
      <div class="receipt-header">
        <div class="receipt-header-logo">AutoSpot</div>
        <div class="receipt-header-sub">Official Parking Receipt</div>
      </div>
      <div class="receipt-slot-section">
        <div class="receipt-slot-label">Assigned Slot</div>
        <div class="receipt-slot-num">P${String(d.slot).padStart(2, '00')}</div>
        ${isPremium ? '<div class="receipt-premium-tag">Premium Member</div>' : ''}
        ${d.isSavedUser && !isPremium ? '<div class="receipt-discount-tag">Saved Member &mdash; Discount Applied</div>' : ''}
      </div>
      <div class="receipt-body">
        <div class="receipt-row"><span class="receipt-row-key">Receipt No.</span><span class="receipt-row-val">ASP${Date.now().toString().slice(-8)}</span></div>
        <div class="receipt-row"><span class="receipt-row-key">Issued</span><span class="receipt-row-val">${now}</span></div>
        <hr class="receipt-divider">
        <div class="receipt-row"><span class="receipt-row-key">Customer Name</span><span class="receipt-row-val">${d.userName}</span></div>
        <div class="receipt-row"><span class="receipt-row-key">Vehicle Reg.</span><span class="receipt-row-val">${d.carNo}</span></div>
        <hr class="receipt-divider">
        <div class="receipt-row"><span class="receipt-row-key">Entry Time</span><span class="receipt-row-val">${d.entryTime || '--'}</span></div>
        <div class="receipt-row"><span class="receipt-row-key">Exit Time</span><span class="receipt-row-val">${d.exitTime || now}</span></div>
        <div class="receipt-row"><span class="receipt-row-key">Duration</span><span class="receipt-row-val">${d.hoursParked} hrs</span></div>
        <hr class="receipt-divider">
        <div class="receipt-row"><span class="receipt-row-key">Rate</span><span class="receipt-row-val">$${d.ratePerHour}/hr</span></div>
        <div class="receipt-row"><span class="receipt-row-key">Base Amount</span><span class="receipt-row-val">$${d.baseAmount.toFixed(2)}</span></div>
        ${d.discountPct > 0 ? `
        <div class="receipt-row">
          <span class="receipt-row-key">Discount (${d.discountPct}%)</span>
          <span class="receipt-row-val" style="color:var(--success-fg);">-$${d.discountAmount.toFixed(2)}</span>
        </div>` : ''}
      </div>
      <div class="receipt-total-section">
        <div class="receipt-total-row">
          <span class="receipt-total-label">Total Due</span>
          <span class="receipt-total-amount">$${d.totalFare.toFixed(2)}</span>
        </div>
      </div>
      <div class="receipt-footer">
        <div class="receipt-footer-text">Thank you for using AutoSpot &mdash; Drive safely</div>
        <div style="font-size:10px;color:var(--text-muted);margin-top:4px;">This is a computer-generated receipt. AutoSpot Parking Management System.</div>
      </div>
    </div>`;
}

// ══════════════════════════════════════════════════════════════
//  SLOT MAP
// ══════════════════════════════════════════════════════════════
async function loadSlotMap() {
  const grid = document.getElementById('slotsGrid');
  grid.innerHTML = '<div style="color:var(--text-secondary);font-size:13px;">Loading...</div>';
  try {
    const r = await api('GET', '/status');
    if (!r.ok) { grid.innerHTML = '<div style="color:var(--danger-fg);">Failed to load slots</div>'; return; }
    const { total, occupiedSlots, free, occupied } = r.data;
    document.getElementById('mapFreeCount').textContent = free;
    document.getElementById('mapOccCount').textContent  = occupied;
    renderSlotGrid(total, occupiedSlots || []);
  } catch (e) {
    grid.innerHTML = '<div style="color:var(--danger-fg);">Cannot reach server</div>';
  }
}

function renderSlotGrid(total, occupied) {
  const grid = document.getElementById('slotsGrid');
  grid.innerHTML = '';
  for (let i = 1; i <= total; i++) {
    const isOcc = occupied.includes(i);
    const el    = document.createElement('div');
    el.className = `slot-card ${isOcc ? 'occupied' : 'available'}`;
    el.innerHTML = `
      <div class="slot-number">P${String(i).padStart(2, '0')}</div>
      ${isOcc ? `<div class="slot-car-icon">${miniCarSVG()}</div>` : ''}
      <div class="slot-label">${isOcc ? 'Occupied' : 'Available'}</div>`;
    if (!isOcc) el.onclick = () => { goTo('screen-park'); resetParkFlow(); };
    grid.appendChild(el);
  }
}

function miniCarSVG() {
  return `<svg viewBox="0 0 40 70" xmlns="http://www.w3.org/2000/svg">
    <rect x="4"  y="6"  width="32" height="58" rx="8"   fill="var(--accent)"   opacity="0.5"/>
    <rect x="8"  y="16" width="24" height="22" rx="4"   fill="var(--accent-dark)" opacity="0.7"/>
    <rect x="6"  y="8"  width="9"  height="6"  rx="2"   fill="rgba(255,240,150,0.8)"/>
    <rect x="25" y="8"  width="9"  height="6"  rx="2"   fill="rgba(255,240,150,0.8)"/>
    <rect x="6"  y="56" width="9"  height="6"  rx="2"   fill="rgba(248,113,113,0.7)"/>
    <rect x="25" y="56" width="9"  height="6"  rx="2"   fill="rgba(248,113,113,0.7)"/>
    <rect x="1"  y="14" width="5"  height="12" rx="2.5" fill="#111"/>
    <rect x="34" y="14" width="5"  height="12" rx="2.5" fill="#111"/>
    <rect x="1"  y="44" width="5"  height="12" rx="2.5" fill="#111"/>
    <rect x="34" y="44" width="5"  height="12" rx="2.5" fill="#111"/>
  </svg>`;
}

// ══════════════════════════════════════════════════════════════
//  ADMIN — PAGE ROUTING
// ══════════════════════════════════════════════════════════════
function showAdminPage(page, navEl) {
  currentAdminPage = page;
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  if (navEl) navEl.classList.add('active');
  const titles = {
    overview: 'Dashboard', sales: 'Sales Analytics', users: 'All Users',
    premium: 'Premium Members', sessions: 'Parking Sessions',
    admins: 'Admin Accounts', config: 'System Configuration'
  };
  document.getElementById('topbarTitle').textContent = titles[page] || page;
  const body = document.getElementById('adminPageBody');
  body.innerHTML = '<div style="color:var(--text-secondary);font-size:13px;padding:40px 0;text-align:center;">Loading...</div>';
  loadAdminPage(page);
}

function loadAdminDashboard() { loadAdminPage(currentAdminPage); }

async function loadAdminPage(page) {
  const body = document.getElementById('adminPageBody');
  if      (page === 'overview')  await renderOverviewPage(body);
  else if (page === 'sales')     await renderSalesPage(body);
  else if (page === 'users')     await renderUsersPage(body);
  else if (page === 'premium')   await renderPremiumPage(body);
  else if (page === 'sessions')  await renderSessionsPage(body);
  else if (page === 'admins')    await renderAdminsPage(body);
  else if (page === 'config')    await renderConfigPage(body);
}

// ── Overview ───────────────────────────────────────────────────
async function renderOverviewPage(body) {
  try {
    const [statsR, slotR] = await Promise.all([api('GET', '/admin/stats'), api('GET', '/status')]);
    const s  = statsR.ok ? statsR.data : {};
    const sl = slotR.ok  ? slotR.data  : {};
    body.innerHTML = `
      <div class="stat-grid">
        <div class="stat-card"><div class="stat-card-accent" style="background:var(--accent);"></div><div class="stat-label">Total Users</div><div class="stat-value" style="color:var(--accent);">${s.totalUsers || 0}</div><div class="stat-delta up">All registered</div></div>
        <div class="stat-card"><div class="stat-card-accent" style="background:var(--success-fg);"></div><div class="stat-label">Free Slots</div><div class="stat-value" style="color:var(--success-fg);">${sl.free || 0}</div><div class="stat-delta up">Currently available</div></div>
        <div class="stat-card"><div class="stat-card-accent" style="background:var(--danger-fg);"></div><div class="stat-label">Occupied</div><div class="stat-value" style="color:var(--danger-fg);">${sl.occupied || 0}</div><div class="stat-delta">Active sessions</div></div>
        <div class="stat-card"><div class="stat-card-accent" style="background:var(--warning-fg);"></div><div class="stat-label">Revenue</div><div class="stat-value" style="color:var(--warning-fg);">$${(s.totalRevenue || 0).toFixed(2)}</div><div class="stat-delta up">Total collected</div></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
        <div class="chart-area"><div class="chart-header"><div><div class="chart-title">Slot Occupancy</div><div class="chart-sub">Current usage</div></div></div><div id="occupancyChart"></div></div>
        <div class="chart-area"><div class="chart-header"><div><div class="chart-title">User Distribution</div><div class="chart-sub">By membership type</div></div></div><div id="userDistChart"></div></div>
      </div>`;
    renderOccupancyBar(sl.occupied || 0, sl.total || 20);
    renderUserDistBar(s.savedUsers || 0, s.totalUsers || 0, s.premiumUsers || 0);
  } catch (e) { body.innerHTML = `<div style="color:var(--danger-fg);">Failed to load: ${e.message}</div>`; }
}

function renderOccupancyBar(occ, total) {
  const pct   = total > 0 ? Math.round(occ / total * 100) : 0;
  const el    = document.getElementById('occupancyChart');
  if (!el) return;
  const color = pct > 80 ? 'var(--danger-fg)' : pct > 50 ? 'var(--warning-fg)' : 'var(--accent)';
  el.innerHTML = `
    <div style="text-align:center;margin-bottom:16px;">
      <div style="font-family:'Space Mono',monospace;font-size:36px;font-weight:700;color:var(--accent);">${pct}%</div>
      <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">Occupancy Rate</div>
    </div>
    <div style="background:var(--bg-tertiary);border-radius:8px;height:12px;overflow:hidden;">
      <div style="height:100%;width:${pct}%;background:${color};border-radius:8px;transition:width 1s;"></div>
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:10px;font-size:12px;color:var(--text-secondary);">
      <span>${occ} occupied</span><span>${total - occ} free</span>
    </div>`;
}

function renderUserDistBar(saved, total, premium) {
  const el = document.getElementById('userDistChart');
  if (!el) return;
  const regular = Math.max(0, total - saved - premium);
  const bars = [
    { label: 'Standard', val: regular, color: 'var(--accent)' },
    { label: 'Saved',    val: saved,   color: 'var(--success-fg)' },
    { label: 'Premium',  val: premium, color: 'var(--premium-fg)' },
  ];
  el.innerHTML = bars.map(b => `
    <div style="margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px;">
        <span style="color:var(--text-secondary);">${b.label}</span>
        <span style="color:var(--text-primary);font-weight:600;">${b.val}</span>
      </div>
      <div style="background:var(--bg-tertiary);border-radius:6px;height:8px;overflow:hidden;">
        <div style="height:100%;width:${total > 0 ? Math.round(b.val/total*100) : 0}%;background:${b.color};border-radius:6px;"></div>
      </div>
    </div>`).join('');
}

// ── Sales ──────────────────────────────────────────────────────
async function renderSalesPage(body) {
  try {
    const sessR     = await api('GET', '/admin/sessions');
    const sessions  = sessR.ok ? sessR.data : [];
    const completed = sessions.filter(s => s.status !== 'active' && s.fare);

    const dailyMap = {};
    const today    = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today); d.setDate(today.getDate() - i);
      dailyMap[d.toISOString().slice(0,10)] = { revenue: 0, sessions: 0 };
    }
    if (completed.length === 0) {
      Object.keys(dailyMap).forEach((k, i) => {
        dailyMap[k].revenue  = Math.round((20 + Math.random()*60 + Math.sin(i)*15)*100)/100;
        dailyMap[k].sessions = Math.floor(4 + Math.random()*10);
      });
    } else {
      completed.forEach(s => {
        const key = (s.exitTime || s.entryTime || '').slice(0,10);
        if (dailyMap[key]) { dailyMap[key].revenue += s.fare||0; dailyMap[key].sessions++; }
      });
    }

    const entries  = Object.entries(dailyMap);
    const maxRev   = Math.max(...entries.map(([,v]) => v.revenue), 1);
    const totalRev = entries.reduce((sum,[,v]) => sum+v.revenue, 0);
    const totalSes = entries.reduce((sum,[,v]) => sum+v.sessions, 0);
    const avgRev   = entries.length > 0 ? totalRev/entries.length : 0;

    body.innerHTML = `
      <div class="stat-grid" style="grid-template-columns:repeat(3,1fr);">
        <div class="stat-card"><div class="stat-card-accent" style="background:var(--success-fg);"></div><div class="stat-label">14-Day Revenue</div><div class="stat-value" style="color:var(--success-fg);">$${totalRev.toFixed(2)}</div></div>
        <div class="stat-card"><div class="stat-card-accent" style="background:var(--accent);"></div><div class="stat-label">Total Sessions</div><div class="stat-value" style="color:var(--accent);">${totalSes}</div></div>
        <div class="stat-card"><div class="stat-card-accent" style="background:var(--warning-fg);"></div><div class="stat-label">Avg Daily Revenue</div><div class="stat-value" style="color:var(--warning-fg);">$${avgRev.toFixed(2)}</div></div>
      </div>
      <div class="chart-area">
        <div class="chart-header"><div><div class="chart-title">Daily Revenue (Last 14 Days)</div><div class="chart-sub">Revenue generated per day</div></div></div>
        <div style="position:relative;height:200px;display:flex;align-items:flex-end;gap:6px;padding-top:30px;">
          ${entries.map(([date, val]) => {
            const pct = maxRev > 0 ? val.revenue/maxRev*100 : 0;
            const shortDate = date.slice(5).replace('-','/');
            return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;">
              <div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;width:100%;">
                <div title="$${val.revenue.toFixed(2)}" style="background:var(--accent);border-radius:4px 4px 0 0;width:100%;height:${Math.max(pct,2)}%;min-height:4px;transition:height .6s;opacity:.85;"></div>
              </div>
              <div style="font-size:9px;color:var(--text-muted);transform:rotate(-45deg);white-space:nowrap;font-family:'Space Mono',monospace;">${shortDate}</div>
            </div>`;
          }).join('')}
        </div>
      </div>
      <div class="chart-area">
        <div class="chart-header"><div><div class="chart-title">Daily Sessions (Last 14 Days)</div><div class="chart-sub">Number of parking sessions per day</div></div></div>
        <div style="position:relative;height:160px;display:flex;align-items:flex-end;gap:6px;padding-top:20px;">
          ${entries.map(([date, val]) => {
            const maxS = Math.max(...entries.map(([,v]) => v.sessions), 1);
            const pct  = val.sessions/maxS*100;
            const shortDate = date.slice(5).replace('-','/');
            return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;">
              <div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;width:100%;">
                <div title="${val.sessions} sessions" style="background:var(--premium-fg);border-radius:4px 4px 0 0;width:100%;height:${Math.max(pct,2)}%;min-height:4px;transition:height .6s;opacity:.8;"></div>
              </div>
              <div style="font-size:9px;color:var(--text-muted);transform:rotate(-45deg);white-space:nowrap;font-family:'Space Mono',monospace;">${shortDate}</div>
            </div>`;
          }).join('')}
        </div>
      </div>`;
  } catch (e) { body.innerHTML = `<div style="color:var(--danger-fg);">Failed to load: ${e.message}</div>`; }
}

// ── Users ──────────────────────────────────────────────────────
async function renderUsersPage(body) {
  try {
    const r = await api('GET', '/admin/users');
    const users = r.ok ? r.data : [];
    allUsers = users;
    body.innerHTML = `
      <div class="section-header"><div class="section-title">All Registered Users</div><span class="section-count">${users.length} total</span></div>
      <div class="search-bar">
        <svg viewBox="0 0 24 24"><path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
        <input class="form-input" id="userSearch" placeholder="Search by name, vehicle or mobile" oninput="filterUserTable(this.value)">
      </div>
      <div class="table-container"><div class="table-scroll"><table>
        <thead><tr><th>ID</th><th>Name</th><th>Mobile</th><th>Vehicle</th><th>Type</th><th>Registered</th><th>Action</th></tr></thead>
        <tbody id="usersBody">${renderUserRows(users)}</tbody>
      </table></div></div>`;
  } catch (e) { body.innerHTML = `<div style="color:var(--danger-fg);">Failed to load: ${e.message}</div>`; }
}

function renderUserRows(users) {
  if (!users.length) return '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:40px;">No users found</td></tr>';
  return users.map(u => `
    <tr>
      <td class="mono" style="color:var(--text-secondary);">#${u.id}</td>
      <td style="font-weight:600;">${u.name}</td>
      <td class="mono">${u.mobile}</td>
      <td><span class="badge badge-accent">${u.carNo}</span></td>
      <td>${u.isPremium ? '<span class="badge badge-premium">Premium</span>' : u.isSaved ? '<span class="badge badge-success">Saved</span>' : '<span class="badge badge-neutral">Standard</span>'}</td>
      <td class="mono" style="color:var(--text-secondary);font-size:11px;">${(u.registeredAt||'').slice(0,10)}</td>
      <td><button class="btn btn-danger btn-sm" onclick="deleteUser(${u.id},'${u.name}')">Remove</button></td>
    </tr>`).join('');
}

function filterUserTable(q) {
  const filtered = allUsers.filter(u =>
    u.name.toLowerCase().includes(q.toLowerCase()) ||
    u.carNo.toLowerCase().includes(q.toLowerCase()) ||
    u.mobile.includes(q));
  const tbody = document.getElementById('usersBody');
  if (tbody) tbody.innerHTML = renderUserRows(filtered);
}

// ── Premium ────────────────────────────────────────────────────
async function renderPremiumPage(body) {
  try {
    const r            = await api('GET', '/admin/users');
    const premiumUsers = (r.ok ? r.data : []).filter(u => u.isPremium);
    const badge = document.getElementById('premiumBadge');
    if (badge) badge.textContent = premiumUsers.length;
    body.innerHTML = `
      <div class="section-header">
        <div style="display:flex;align-items:center;gap:12px;">
          <div class="section-title">Premium Members</div>
          <div class="premium-indicator"><svg viewBox="0 0 24 24"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/></svg>Premium Tier</div>
        </div>
        <span class="section-count">${premiumUsers.length} members</span>
      </div>
      <div class="info-notice" style="margin-bottom:16px;">Premium members receive priority slot assignment and are billed at the premium rate on checkout.</div>
      <div class="table-container"><div class="table-scroll"><table>
        <thead><tr><th>ID</th><th>Name</th><th>Mobile</th><th>Vehicle</th><th>Joined</th><th>Action</th></tr></thead>
        <tbody>${premiumUsers.length
          ? premiumUsers.map(u => `
              <tr>
                <td class="mono" style="color:var(--text-secondary);">#${u.id}</td>
                <td style="font-weight:600;">${u.name}</td>
                <td class="mono">${u.mobile}</td>
                <td><span class="badge badge-accent">${u.carNo}</span></td>
                <td class="mono" style="color:var(--text-secondary);font-size:11px;">${(u.registeredAt||'').slice(0,10)}</td>
                <td><button class="btn btn-danger btn-sm" onclick="deleteUser(${u.id},'${u.name}')">Remove</button></td>
              </tr>`).join('')
          : '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:40px;">No premium members yet</td></tr>'}
        </tbody>
      </table></div></div>`;
  } catch (e) { body.innerHTML = `<div style="color:var(--danger-fg);">Failed to load: ${e.message}</div>`; }
}

// ── Sessions ───────────────────────────────────────────────────
async function renderSessionsPage(body) {
  try {
    const r = await api('GET', '/admin/sessions');
    const sessions = r.ok ? r.data : [];
    body.innerHTML = `
      <div class="section-header"><div class="section-title">Parking Sessions</div><span class="section-count">${sessions.length} total</span></div>
      <div class="table-container"><div class="table-scroll"><table>
        <thead><tr><th>ID</th><th>Vehicle</th><th>Slot</th><th>Entry</th><th>Exit</th><th>Duration</th><th>Fare</th><th>Status</th></tr></thead>
        <tbody>${sessions.length
          ? sessions.slice(0,100).map(s => `
              <tr>
                <td class="mono" style="color:var(--text-secondary);">#${s.id}</td>
                <td><span class="badge badge-accent">${s.carNo}</span></td>
                <td class="mono">P${String(s.slot).padStart(2,'0')}</td>
                <td class="mono" style="font-size:11px;color:var(--text-secondary);">${(s.entryTime||'').slice(0,16)}</td>
                <td class="mono" style="font-size:11px;color:var(--text-secondary);">${s.exitTime ? s.exitTime.slice(0,16) : '--'}</td>
                <td class="mono">${s.hours ? s.hours+'h' : '--'}</td>
                <td class="mono" style="color:var(--accent);">${s.fare ? '$'+s.fare.toFixed(2) : '--'}</td>
                <td>${s.status==='active' ? '<span class="badge badge-success">Active</span>' : '<span class="badge badge-neutral">Completed</span>'}</td>
              </tr>`).join('')
          : '<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:40px;">No sessions yet</td></tr>'}
        </tbody>
      </table></div></div>`;
  } catch (e) { body.innerHTML = `<div style="color:var(--danger-fg);">Failed to load: ${e.message}</div>`; }
}

// ── Admins ─────────────────────────────────────────────────────
async function renderAdminsPage(body) {
  try {
    const r      = await api('GET', '/admin/admins');
    const admins = r.ok ? r.data : [];
    body.innerHTML = `
      <div class="section-header"><div class="section-title">Admin Accounts</div><span class="section-count">${admins.length}</span></div>
      <div class="card" style="margin-bottom:20px;">
        <div style="font-size:13px;font-weight:700;color:var(--text-primary);margin-bottom:16px;">Add Administrator</div>
        <div style="display:flex;gap:12px;flex-wrap:wrap;">
          <div class="form-group" style="flex:1;min-width:150px;"><label class="form-label">Username</label><input class="form-input" id="newAdminUser" placeholder="Enter username"></div>
          <div class="form-group" style="flex:1;min-width:150px;"><label class="form-label">Password</label><input class="form-input" id="newAdminPass" type="password" placeholder="Enter password"></div>
          <div class="form-group" style="min-width:120px;"><label class="form-label">Role</label><select class="form-input" id="newAdminRole"><option value="admin">Admin</option><option value="superadmin">Superadmin</option></select></div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="addAdmin()">Add Admin</button>
      </div>
      <div class="table-container"><div class="table-scroll"><table>
        <thead><tr><th>ID</th><th>Username</th><th>Role</th><th>Action</th></tr></thead>
        <tbody>${admins.map(a => `
          <tr>
            <td class="mono" style="color:var(--text-secondary);">#${a.id}</td>
            <td style="font-weight:600;">${a.username}</td>
            <td>${a.role==='superadmin' ? '<span class="badge badge-warning">Superadmin</span>' : '<span class="badge badge-accent">Admin</span>'}</td>
            <td>${admins.length > 1 ? `<button class="btn btn-danger btn-sm" onclick="deleteAdmin(${a.id})">Remove</button>` : '<span style="color:var(--text-muted);font-size:11px;">Protected</span>'}</td>
          </tr>`).join('')}
        </tbody>
      </table></div></div>`;
  } catch (e) { body.innerHTML = `<div style="color:var(--danger-fg);">Failed to load: ${e.message}</div>`; }
}

// ── Config ─────────────────────────────────────────────────────
async function renderConfigPage(body) {
  try {
    const r   = await api('GET', '/admin/config');
    const cfg = r.ok ? r.data : {};
    body.innerHTML = `
      <div class="section-header"><div class="section-title">System Configuration</div></div>
      <div class="card" style="max-width:500px;">
        <div class="form-group"><label class="form-label">Total Parking Slots</label><input class="form-input" id="cfgSlots" type="number" min="5" max="200" value="${cfg.total_slots||20}"></div>
        <div class="form-group"><label class="form-label">Standard Rate ($ per hour)</label><input class="form-input" id="cfgRate" type="number" step="0.5" min="1" value="${cfg.rate_per_hour||5}"></div>
        <div class="form-group"><label class="form-label">Saved User Discount (%)</label><input class="form-input" id="cfgDisc" type="number" min="0" max="80" value="${cfg.saved_discount_pct||20}"></div>
        <div class="form-group"><label class="form-label">Premium Rate ($ per hour)</label><input class="form-input" id="cfgPremRate" type="number" step="0.5" min="1" value="${cfg.premium_rate||8}"></div>
        <button class="btn btn-primary" onclick="saveConfig()">Save Configuration</button>
      </div>`;
  } catch (e) { body.innerHTML = `<div style="color:var(--danger-fg);">Failed to load: ${e.message}</div>`; }
}

// ── Admin actions ──────────────────────────────────────────────
async function deleteUser(id, name) {
  if (!confirm(`Remove user "${name}"? Their parking history will also be deleted.`)) return;
  showLoader('Removing user');
  try {
    const r = await api('DELETE', `/admin/users/${id}`);
    hideLoader();
    if (!r.ok) { toast(r.msg||'Failed to remove','error'); return; }
    toast(`User ${name} removed`,'info');
    loadAdminPage(currentAdminPage);
  } catch (e) { hideLoader(); toast(e.message,'error'); }
}

async function addAdmin() {
  const u    = document.getElementById('newAdminUser').value.trim();
  const p    = document.getElementById('newAdminPass').value.trim();
  const role = document.getElementById('newAdminRole').value;
  if (!u || !p) { toast('Enter username and password','error'); return; }
  showLoader('Adding admin');
  try {
    const r = await api('POST','/admin/admins',{username:u,password:p,role});
    hideLoader();
    if (!r.ok) { toast(r.msg||'Failed to add','error'); return; }
    toast('Admin added','success');
    loadAdminPage('admins');
  } catch (e) { hideLoader(); toast(e.message,'error'); }
}

async function deleteAdmin(id) {
  if (!confirm('Remove this administrator?')) return;
  showLoader('Removing admin');
  try {
    const r = await api('DELETE',`/admin/admins/${id}`);
    hideLoader();
    if (!r.ok) { toast(r.msg||'Failed to remove','error'); return; }
    toast('Admin removed','info');
    loadAdminPage('admins');
  } catch (e) { hideLoader(); toast(e.message,'error'); }
}

async function saveConfig() {
  const slots    = parseInt(document.getElementById('cfgSlots').value);
  const rate     = parseFloat(document.getElementById('cfgRate').value);
  const disc     = parseInt(document.getElementById('cfgDisc').value);
  const premRate = parseFloat(document.getElementById('cfgPremRate').value);
  if (isNaN(slots)||isNaN(rate)||isNaN(disc)||isNaN(premRate)) { toast('Please enter valid configuration values','error'); return; }
  showLoader('Saving configuration');
  try {
    const r = await api('POST','/admin/config',{totalSlots:slots,ratePerHour:rate,savedDiscount:disc,premiumRate:premRate});
    hideLoader();
    if (!r.ok) { toast(r.msg||'Save failed','error'); return; }
    toast('Configuration saved','success');
  } catch (e) { hideLoader(); toast(e.message,'error'); }
}

function adminLogout() {
  goTo('screen-login');
  toast('Signed out','info');
}

// ══════════════════════════════════════════════════════════════
//  INIT
// ══════════════════════════════════════════════════════════════
updateThemeLabels();
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get('car')) {
  document.getElementById('loginCarNo').value = urlParams.get('car').toUpperCase();
}
