// ===== CONFIG =====
const API = 'http://localhost:8080/api';
let token = localStorage.getItem('km_token');
let currentUser = JSON.parse(localStorage.getItem('km_user') || 'null');
let orderItems = [];
let menuCache = [];

// ===== INIT =====
window.onload = () => {
  document.getElementById('today-date').textContent = new Date().toLocaleDateString('ar-EG', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
  initPinBoxes();
  if (token && currentUser) showDashboard();
  else document.querySelector('.pin-box')?.focus();
};

// ===== API HELPER =====
async function api(path, method = 'GET', body = null) {
  const opts = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    }
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(API + path, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'خطأ في الطلب');
  return data;
}

// ===== PIN BOXES LOGIC =====
function initPinBoxes() {
  const boxes = document.querySelectorAll('.pin-box');
  boxes.forEach((box, i) => {
    box.addEventListener('input', () => {
      const val = box.value.replace(/[^0-9]/g, '').slice(-1);
      box.value = val;
      box.classList.toggle('filled', val !== '');
      if (val && i < boxes.length - 1) boxes[i + 1].focus();
      const code = [...boxes].map(b => b.value).join('');
      if (code.length === 8) doLogin();
    });
    box.addEventListener('keydown', e => {
      if (e.key === 'Backspace' && !box.value && i > 0) {
        boxes[i - 1].value = '';
        boxes[i - 1].classList.remove('filled');
        boxes[i - 1].focus();
      }
      if (e.key === 'ArrowLeft'  && i < boxes.length - 1) boxes[i + 1].focus();
      if (e.key === 'ArrowRight' && i > 0)                boxes[i - 1].focus();
    });
    box.addEventListener('paste', e => {
      e.preventDefault();
      const pasted = (e.clipboardData.getData('text') || '').replace(/[^0-9]/g, '').slice(0, 8);
      [...pasted].forEach((ch, j) => {
        if (boxes[i + j]) { boxes[i + j].value = ch; boxes[i + j].classList.add('filled'); }
      });
      const next = boxes[Math.min(i + pasted.length, boxes.length - 1)];
      next.focus();
      if (pasted.length === 8) doLogin();
    });
  });
}

function getPinCode() {
  return [...document.querySelectorAll('.pin-box')].map(b => b.value).join('');
}

function clearPin() {
  document.querySelectorAll('.pin-box').forEach(b => { b.value = ''; b.classList.remove('filled'); });
  document.querySelector('.pin-box').focus();
}

async function doLogin() {
  const code = getPinCode();
  if (code.length < 8) return;
  const btn = document.getElementById('login-btn');
  const err = document.getElementById('login-error');
  err.style.display = 'none';
  btn.disabled = true; btn.textContent = 'جاري التحقق...';
  try {
    const data = await api('/auth/login', 'POST', { code });
    token = data.token;
    currentUser = data.user;
    localStorage.setItem('km_token', token);
    localStorage.setItem('km_user', JSON.stringify(currentUser));
    showDashboard();
    applyPermissions();
    checkCurrentShift?.();
    initDevice?.();
  } catch (e) {
    err.textContent = e.message; err.style.display = 'block';
    clearPin();
  } finally {
    btn.disabled = false; btn.textContent = 'دخول';
  }
}

function doLogout() {
  token = null; currentUser = null;
  localStorage.removeItem('km_token'); localStorage.removeItem('km_user');
  document.getElementById('dashboard-page').style.display = 'none';
  document.getElementById('login-page').style.display = 'flex';
}

function showDashboard() {
  document.getElementById('login-page').style.display = 'none';
  document.getElementById('dashboard-page').style.display = 'block';
  const initials = currentUser.name.split(' ').map(w => w[0]).join('').slice(0, 2);
  document.getElementById('user-avatar').textContent = initials;
  document.getElementById('sidebar-name').textContent = currentUser.name;
  document.getElementById('sidebar-role').textContent = currentUser.role === 'admin' ? 'أدمن' : 'موظف';
  if (currentUser.role !== 'admin') {
    document.querySelectorAll('.admin-only').forEach(el => el.style.display = 'none');
  }
  loadDashboard();
  loadMenuCache();
}

// ===== NAVIGATION =====
function showSection(name, el) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const section = document.getElementById('section-' + name);
  if (section) section.classList.add('active');
  if (el) el.closest('.nav-item')?.classList.add('active');
  if (name === 'orders')    loadOrdersSection();
  if (name === 'menu')      loadMenu();
  if (name === 'customers') loadCustomers();
  if (name === 'reports')   loadReports();
  if (name === 'users')     loadUsers?.();
  if (name === 'shifts')     loadShifts?.();
  if (name === 'settings')  switchSettingsTab?.('cats');
  if (name === 'tables')    loadTables?.();
  if (name === 'delivery-accounts')    loadTables?.();
}
async function loadShifts() {
  console.log("shifts........?");
  
}
// ===== DASHBOARD =====

async function loadDashboard() {
  try {
    const d = await api('/reports/dashboard');
    const s = d.stats;

    // ── Stats Cards ──
    animateNumber('stat-today',     s.todayOrders);
    animateNumber('stat-total',     s.totalOrders);
    animateNumber('stat-pending',   s.pendingOrders);
    animateNumber('stat-customers', s.totalCustomers);
    animateNumber('stat-menu',      s.menuItemsCount);

    document.getElementById('stat-rev-today').textContent =
      s.todayRevenue.toLocaleString('ar-EG') + ' ج';
    document.getElementById('stat-rev-total').textContent =
      s.totalRevenue.toLocaleString('ar-EG') + ' ج';

    // ── Charts ──
    drawDonut(s.ordersByType);
    await loadRevenueChart();
    await loadRecentOrders();

  } catch (e) {
    console.error('loadDashboard error:', e);
    showToast('خطأ في تحميل لوحة التحكم', 'error');
  }
}

// ===== ANIMATE NUMBER =====
function animateNumber(elId, target) {
  const el = document.getElementById(elId);
  if (!el) return;
  const start    = parseInt(el.textContent) || 0;
  const duration = 600;
  const steps    = 30;
  const step     = (target - start) / steps;
  let   current  = start;
  let   count    = 0;
  const timer = setInterval(() => {
    count++;
    current += step;
    el.textContent = Math.round(count < steps ? current : target);
    if (count >= steps) clearInterval(timer);
  }, duration / steps);
}

// ===== REVENUE CHART =====
async function loadRevenueChart() {
  const chart = document.getElementById('revenue-chart');
  chart.innerHTML = `<div class="empty-state" style="width:100%"><p>جاري التحميل...</p></div>`;

  try {
    const d = await api('/reports/revenue?period=7');

    if (!d.revenue?.length) {
      chart.innerHTML = `<div class="empty-state" style="width:100%"><p>لا توجد بيانات</p></div>`;
      return;
    }

    const max = Math.max(...d.revenue.map(r => r.revenue)) || 1;

    chart.innerHTML = d.revenue.map(r => {
      const pct = Math.round((r.revenue / max) * 100);
      const day = new Date(r._id).toLocaleDateString('ar-EG', { weekday: 'short' });
      const val = r.revenue >= 1000
        ? (r.revenue / 1000).toFixed(1) + 'k'
        : r.revenue;

      return `
        <div class="bar-wrap" title="${r.revenue.toLocaleString('ar-EG')} ج — ${r.count} أوردر">
          <div class="bar-val">${val}</div>
          <div class="bar" style="height:${Math.max(pct, 4)}%"></div>
          <div class="bar-label">${day}</div>
        </div>`;
    }).join('');

  } catch (e) {
    chart.innerHTML = `<div class="empty-state" style="width:100%"><p>فشل تحميل البيانات</p></div>`;
  }
}

// ===== DONUT CHART =====
function drawDonut(byType) {
  const colors = {
    delivery: '#5b9cf0',
    pickup:   '#a070f0',
    'dine-in':'#4caf7d',
  };
  const labels = {
    delivery: '🚗 توصيل',
    pickup:   '🏃 استلام',
    'dine-in':'🍽️ صالة',
  };

  const total  = byType.reduce((s, t) => s + t.count, 0) || 1;
  const r      = 40, cx = 50, cy = 50;
  const circ   = 2 * Math.PI * r;
  const svg    = document.getElementById('donut-svg');

  // امسح الـ arcs القديمة
  svg.querySelectorAll('.arc').forEach(a => a.remove());

  // ارسم الـ arcs
  let offset = 0;
  byType.forEach(t => {
    if (!t.count) return;
    const pct    = t.count / total;
    const dash   = pct * circ;
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', cx);
    circle.setAttribute('cy', cy);
    circle.setAttribute('r',  r);
    circle.setAttribute('fill', 'none');
    circle.setAttribute('stroke', colors[t._id] || '#888');
    circle.setAttribute('stroke-width', '16');
    circle.setAttribute('stroke-dasharray',  `${dash} ${circ - dash}`);
    circle.setAttribute('stroke-dashoffset', -(offset * circ));
    circle.setAttribute('class', 'arc');
    circle.style.transform       = 'rotate(-90deg)';
    circle.style.transformOrigin = '50% 50%';
    circle.style.transition      = 'stroke-dasharray 0.5s ease';
    svg.appendChild(circle);
    offset += pct;
  });

  // Legend
  const legend = document.getElementById('donut-legend');
  if (!byType.length) {
    legend.innerHTML = `<p style="font-size:12px;color:var(--text-dim);text-align:center;">لا توجد بيانات</p>`;
    return;
  }

  legend.innerHTML = byType.map(t => {
    const pct = Math.round((t.count / total) * 100);
    return `
      <div class="legend-item">
        <div style="display:flex; align-items:center; gap:6px;">
          <div class="legend-dot" style="background:${colors[t._id] || '#888'}"></div>
          <span>${labels[t._id] || t._id}</span>
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="color:var(--text-dim); font-size:11px;">${pct}%</span>
          <strong>${t.count}</strong>
        </div>
      </div>`;
  }).join('');
}

// ===== RECENT ORDERS =====
async function loadRecentOrders() {
  const tbody = document.getElementById('recent-orders-body');
  tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:20px;color:var(--text-dim);">جاري التحميل...</td></tr>`;

  try {
    const d      = await api('/orders?limit=5');
    const recent = d.orders?.slice(0, 5) || [];

    if (!recent.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-state"><p>لا توجد طلبات</p></td></tr>`;
      return;
    }

    tbody.innerHTML = recent.map(o => `
      <tr style="cursor:pointer;" onclick="showSection('orders', document.querySelector('.nav-item[onclick*=orders]'))">
        <td><strong style="color:var(--gold);">${o.orderNumber}</strong></td>
        <td>${o.customer?.name || '—'}</td>
        <td><span class="badge badge-${o.type}">${typeLabel(o.type)}</span></td>
        <td><strong>${o.totalAmount?.toLocaleString('ar-EG')} ج</strong></td>
        <td><span class="badge badge-${o.status}">${statusLabel(o.status)}</span></td>
        <td style="color:var(--text-muted); font-size:12px;">${timeAgo(o.createdAt)}</td>
      </tr>`).join('');

  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-state"><p>فشل تحميل الطلبات</p></td></tr>`;
  }
}

// ===== HELPERS =====
function typeLabel(t) {
  return {
    delivery: '🚗 توصيل',
    pickup:   '🏃 استلام',
    'dine-in':'🍽️ صالة',
  }[t] || t;
}

function statusLabel(s) {
  return {
    pending:   '⏳ معلق',
    confirmed: '✅ مؤكد',
    preparing: '👨‍🍳 يتحضر',
    ready:     '🔔 جاهز',
    delivered: '✔ تم التوصيل',
    cancelled: '❌ ملغي',
  }[s] || s;
}

function timeAgo(date) {
  const diff = Date.now() - new Date(date);
  if (diff < 60000)    return 'الآن';
  if (diff < 3600000)  return Math.floor(diff / 60000)    + ' د';
  if (diff < 86400000) return Math.floor(diff / 3600000)  + ' س';
  return Math.floor(diff / 86400000) + ' يوم';
}

async function loadRevenueChart() {
  try {
    const d = await api('/reports/revenue?period=7');
    const chart = document.getElementById('revenue-chart');
    if (!d.revenue.length) {
      chart.innerHTML = '<div class="empty-state" style="width:100%"><p>لا توجد بيانات</p></div>';
      return;
    }
    const max = Math.max(...d.revenue.map(r => r.revenue)) || 1;
    chart.innerHTML = d.revenue.map(r => {
      const pct = Math.round((r.revenue / max) * 100);
      const day = new Date(r._id).toLocaleDateString('ar-EG', { weekday: 'short' });
      return `<div class="bar-wrap">
        <div class="bar-val">${Math.round(r.revenue / 1000)}k</div>
        <div class="bar" style="height:${pct}%"></div>
        <div class="bar-label">${day}</div>
      </div>`;
    }).join('');
  } catch (e) {}
}

function drawDonut(byType) {
  const colors = { delivery: '#5b9cf0', pickup: '#a070f0', 'dine-in': '#4caf7d' };
  const labels = { delivery: 'توصيل', pickup: 'استلام', 'dine-in': 'صالة' };
  const total = byType.reduce((s, t) => s + t.count, 0) || 1;
  let offset = 0;
  const r = 40, cx = 50, cy = 50, circ = 2 * Math.PI * r;
  const svg = document.getElementById('donut-svg');
  svg.querySelectorAll('.arc').forEach(a => a.remove());
  byType.forEach(t => {
    const pct = t.count / total;
    const dash = pct * circ;
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', cx); circle.setAttribute('cy', cy); circle.setAttribute('r', r);
    circle.setAttribute('fill', 'none');
    circle.setAttribute('stroke', colors[t._id] || '#888');
    circle.setAttribute('stroke-width', '16');
    circle.setAttribute('stroke-dasharray', `${dash} ${circ - dash}`);
    circle.setAttribute('stroke-dashoffset', -offset * circ);
    circle.setAttribute('class', 'arc');
    circle.style.transform = 'rotate(-90deg)';
    circle.style.transformOrigin = '50% 50%';
    svg.appendChild(circle);
    offset += pct;
  });
  const legend = document.getElementById('donut-legend');
  legend.innerHTML = byType.map(t => `
    <div class="legend-item">
      <div style="display:flex;align-items:center">
        <div class="legend-dot" style="background:${colors[t._id] || '#888'}"></div>
        <span>${labels[t._id] || t._id}</span>
      </div>
      <strong>${t.count}</strong>
    </div>`).join('');
}

async function loadRecentOrders() {
  try {
    const d = await api('/orders');
    const recent = d.orders.slice(0, 5);
    const tbody = document.getElementById('recent-orders-body');
    if (!recent.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state"><p>لا توجد طلبات</p></td></tr>';
      return;
    }
    tbody.innerHTML = recent.map(o => `
      <tr>
        <td><strong>${o.orderNumber}</strong></td>
        <td>${o.customer.name}</td>
        <td><span class="badge badge-${o.type}">${typeLabel(o.type)}</span></td>
        <td><strong>${o.totalAmount} ج</strong></td>
        <td><span class="badge badge-${o.status}">${statusLabel(o.status)}</span></td>
        <td style="color:var(--text-muted)">${timeAgo(o.createdAt)}</td>
      </tr>`).join('');
  } catch (e) {}
}

// ===== ORDERS =====
async function loadOrdersSection() {
  // const status = document.getElementById('filter-status')?.value || '';
  // const type   = document.getElementById('filter-type')?.value   || '';
  // let q = '?';
  // if (status) q += 'status=' + status + '&';
  // if (type)   q += 'type='   + type   + '&';
  try {
  //   const d = await api('/orders' + q);
    console.log("loading orders....");
    
    // const tbody = document.getElementById('orders-body');
    // if (!d.orders.length) {
    //   tbody.innerHTML = '<tr><td colspan="8" class="empty-state"><div class="icon">📋</div><p>لا توجد طلبات</p></td></tr>';
    //   return;
    // }
    // tbody.innerHTML = d.orders.map(o => `
    //   <tr>
    //     <td><strong>${o.orderNumber}</strong></td>
    //     <td>${o.customer.name}</td>
    //     <td style="color:var(--text-muted)">${o.customer.phone}</td>
    //     <td><span class="badge badge-${o.type}">${typeLabel(o.type)}</span></td>
    //     <td><strong>${o.totalAmount} ج</strong></td>
    //     <td><span class="badge badge-${o.status}">${statusLabel(o.status)}</span></td>
    //     <td style="color:var(--text-muted);font-size:12px">${new Date(o.createdAt).toLocaleDateString('ar-EG')}</td>
    //     <td>
    //       <div class="status-actions">
    //         ${nextStatuses(o.status).map(s =>
    //           `<button class="status-btn" onclick="updateStatus('${o._id}','${s}')">${statusLabel(s)}</button>`
    //         ).join('')}
    //       </div>
    //     </td>
    //   </tr>`).join('');
  } catch (e) { showToast('خطأ في تحميل الطلبات', 'error'); }
}

async function updateStatus(id, status) {
  try {
    await api('/orders/' + id + '/status', 'PUT', { status });
    showToast('تم تحديث الحالة إلى: ' + statusLabel(status), 'success');
    loadOrdersSection();
  } catch (e) { showToast(e.message, 'error'); }
}

function nextStatuses(current) {
  const flow = {
    pending:   ['confirmed', 'cancelled'],
    confirmed: ['preparing', 'cancelled'],
    preparing: ['ready'],
    ready:     ['delivered']
  };
  return flow[current] || [];
}

// ===== MENU =====
async function loadMenuCache() {
  try {
    const d = await api('/menu');
    menuCache = d.items;
  } catch (e) {}
}

async function loadMenu() {
  try {
    const d = await api('/menu');
    
    menuCache = d.items;
    // console.log(menuCache);

    const grid = document.getElementById('menu-grid');
    if (!d.items.length) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><div class="icon">🍴</div><p>لا توجد أصناف</p></div>';
      return;
    }
    grid.innerHTML = d.items.map(item => `
      <div class="menu-card">
        <div class="menu-card-top">
          <div>
            <div class="menu-card-name">${item.nameAr}</div>
            <div class="menu-card-cat">${item.category}</div>
          </div>
          <div class="menu-card-price">${item.price} ج</div>
        </div>
        ${item.description ? `<p style="font-size:12px;color:var(--text-muted);margin:6px 0">${item.description}</p>` : ''}
        <div class="menu-card-footer">
          <div class="avail-toggle" onclick="toggleAvail('${item.id}', this)">
            <div class="toggle-switch ${item.isAvailable ? 'on' : ''}"></div>
            <span>${item.isAvailable ? 'متاح' : 'غير متاح'}</span>
          </div>
          ${currentUser.role === 'admin' ? `
          <div style="display:flex;gap:6px">
            <button class="btn btn-ghost btn-sm" onclick="editItem(${menuCache.indexOf(item)})">تعديل</button>
            <button class="btn btn-danger btn-sm" onclick="deleteItem('${item.id}')">حذف</button>
          </div>` : ''}
        </div>
        <div style="font-size:11px;color:var(--text-dim);margin-top:8px">⏱ ${item.preparationTime} دقيقة</div>
      </div>`).join('');
  } catch (e) {}
}

// async function toggleAvail(id, val, el) {
//   try {
//     await api('/menu/' + id, 'PUT', { isAvailable: val });
//     const sw    = el.querySelector('.toggle-switch');
//     const label = el.querySelector('span');
//     if (val) { sw.classList.add('on'); label.textContent = 'متاح'; }
//     else     { sw.classList.remove('on'); label.textContent = 'غير متاح'; }
//     showToast('تم التحديث', 'success');
//   } catch (e) { showToast(e.message, 'error'); }
// }
async function toggleAvail(id, el) {
  // ✅ اقرأ الحالة الحالية من الـ DOM مش من الـ parameter
  const sw       = el.querySelector('.toggle-switch');
  const label    = el.querySelector('span');
  const isNowOn  = sw.classList.contains('on');
  const newVal   = !isNowOn; // العكس

  try {
    await api('/menu/' + id, 'PUT', { isAvailable: newVal });
    // ✅ حدّث الـ UI بعد ما السيرفر يرد بنجاح بس
    if (newVal) { sw.classList.add('on');    label.textContent = 'متاح'; }
    else        { sw.classList.remove('on'); label.textContent = 'غير متاح'; }
    showToast('تم التحديث', 'success');
  } catch (e) {
    showToast(e.message, 'error');
    // ✅ لو فشل، الـ UI مش بيتغير
  }
}

// ===== GLOBALS =====
let allCategories = [];
let allPrinters   = [];

async function loadModalSelects() {
  try {
    const [catsRes, printersRes] = await Promise.all([
      api('/categories'),
      api('/printers'),
    ]);
    allCategories = catsRes.categories || [];
    allPrinters   = printersRes.printers || [];

    const catSel = document.getElementById('item-category');
    catSel.innerHTML = '<option value="">— اختر فئة —</option>' +
      allCategories.map(c => `<option value="${c.name}">${c.icon} ${c.name}</option>`).join('');

    const prtSel = document.getElementById('item-printer');
    prtSel.innerHTML = '<option value="">— بدون طابعة محددة —</option>' +
      allPrinters.map(p =>
        `<option value="${p.id}">${p.name} (${printerTypeLabel(p.type)})</option>`
      ).join('');
  } catch (e) { console.error('loadModalSelects:', e); }
}

function printerTypeLabel(type) {
  return { kitchen: 'مطبخ', cashier: 'كاشير', bar: 'بار', other: 'أخرى' }[type] || type;
}

// ===== OPEN ADD ITEM =====
async function openAddItem() {
  document.getElementById('modal-item-title').textContent      = 'إضافة صنف جديد';
  document.getElementById('item-id').value                     = '';
  document.getElementById('item-nameAr').value                 = '';
  document.getElementById('item-name').value                   = '';
  document.getElementById('item-sku').value                    = '';
  document.getElementById('item-price').value                  = '';
  document.getElementById('item-corporatePrice').value         = '';
  document.getElementById('item-desc').value                   = '';
  document.getElementById('item-prep').value                   = '15';
  document.getElementById('scan-direct').checked               = true;
  document.getElementById('extras-editor').innerHTML           = '';
  await loadModalSelects();
  switchTab('manual');
  openModal('modal-item');
}

// ===== EDIT ITEM — الدالة الوحيدة (اتدمجت openEditItem + editItem) =====
// async function editItem(item) {
//   document.getElementById('modal-item-title').textContent      = 'تعديل الصنف';
//   // ✅ PostgreSQL بيرجع id مش _id
//   document.getElementById('item-id').value                     = item.id || item._id || '';
//   document.getElementById('item-nameAr').value                 = item.nameAr        || '';
//   document.getElementById('item-name').value                   = item.name          || '';
//   document.getElementById('item-sku').value                    = item.sku           || '';
//   document.getElementById('item-price').value                  = item.price         || '';
//   document.getElementById('item-corporatePrice').value         = item.corporatePrice || '';
//   document.getElementById('item-desc').value                   = item.description   || '';
//   document.getElementById('item-prep').value                   = item.preparationTime || 15;

//   if (item.scanDirect === false) {
//     document.getElementById('scan-popup').checked  = true;
//   } else {
//     document.getElementById('scan-direct').checked = true;
//   }

//   await loadModalSelects();

//   document.getElementById('item-category').value = item.category  || '';
//   // ✅ printerId ممكن يكون object أو string
//   document.getElementById('item-printer').value  = item.printerId?._id || item.printerId || '';

//   const editor = document.getElementById('extras-editor');
//   editor.innerHTML = '';
//   (item.extras || []).forEach(ex => addExtraRow(ex.name, ex.price));

//   switchTab('manual');
//   openModal('modal-item');
// }
// وغيّر دالة editItem تاخد id وتجيب الـ item من الـ cache
async function editItem(index) {
  const item = menuCache[index];
  if (!item) { showToast('خطأ في تحميل الصنف', 'error'); return; }

  document.getElementById('modal-item-title').textContent = 'تعديل الصنف';
  document.getElementById('item-id').value                = item.id || '';
  document.getElementById('item-nameAr').value            = item.nameAr        || '';
  document.getElementById('item-name').value              = item.name          || '';
  document.getElementById('item-sku').value               = item.sku           || '';
  document.getElementById('item-price').value             = item.price         || '';
  document.getElementById('item-corporatePrice').value    = item.corporatePrice || '';
  document.getElementById('item-desc').value              = item.description   || '';
  document.getElementById('item-prep').value              = item.preparationTime || 15;

  if (item.scanDirect === false) {
    document.getElementById('scan-popup').checked  = true;
  } else {
    document.getElementById('scan-direct').checked = true;
  }

  await loadModalSelects();

  document.getElementById('item-category').value = item.category || '';
  document.getElementById('item-printer').value  = item.printerId?._id || item.printerId || '';

  const editor = document.getElementById('extras-editor');
  editor.innerHTML = '';
  let extras = item.extras || [];
  if (typeof extras === 'string') {
    try { extras = JSON.parse(extras); } catch { extras = []; }
  }
  if (Array.isArray(extras)) extras.forEach(ex => addExtraRow(ex.name, ex.price));

  switchTab('manual');
  openModal('modal-item');
}
// ===== EXTRAS =====
function addExtraRow(name = '', price = 0) {
  const editor = document.getElementById('extras-editor');
  const div = document.createElement('div');
  div.style.cssText = 'display:flex; gap:8px; align-items:center;';
  div.innerHTML = `
    <input placeholder="اسم الإضافة" value="${name}"
      style="flex:2; background:var(--surface2); border:1px solid var(--border);
      border-radius:var(--radius-sm); padding:8px 10px; color:var(--text);
      font-size:13px; font-family:inherit; outline:none;"/>
    <input type="number" placeholder="السعر" value="${price}" min="0"
      style="flex:1; background:var(--surface2); border:1px solid var(--border);
      border-radius:var(--radius-sm); padding:8px 10px; color:var(--text);
      font-size:13px; font-family:inherit; outline:none;"/>
    <button type="button" onclick="this.parentElement.remove()"
      style="background:rgba(224,85,85,0.1); border:1px solid rgba(224,85,85,0.3);
      color:var(--danger); border-radius:var(--radius-sm); padding:6px 10px;
      cursor:pointer; font-size:13px;">✕</button>`;
  editor.appendChild(div);
}

function getExtrasFromEditor() {
  return [...document.getElementById('extras-editor').children].map(row => {
    const inputs = row.querySelectorAll('input');
    return { name: inputs[0].value.trim(), price: Number(inputs[1].value) || 0 };
  }).filter(e => e.name);
}

// ===== SAVE ITEM =====
async function saveItem() {
  const id = document.getElementById('item-id').value;
  const body = {
    nameAr:          document.getElementById('item-nameAr').value.trim(),
    name:            document.getElementById('item-name').value.trim(),
    sku:             document.getElementById('item-sku').value.trim() || undefined,
    category:        document.getElementById('item-category').value,
    price:           Number(document.getElementById('item-price').value),
    corporatePrice:  document.getElementById('item-corporatePrice').value
                       ? Number(document.getElementById('item-corporatePrice').value)
                       : null,
    description:     document.getElementById('item-desc').value.trim(),
    preparationTime: Number(document.getElementById('item-prep').value) || 15,
    printerId:       document.getElementById('item-printer').value || null,
    scanDirect:      document.getElementById('scan-direct').checked,
    extras:          getExtrasFromEditor(),
  };

  if (!body.nameAr || !body.name || !body.price || !body.category) {
    showToast('الاسم والفئة والسعر مطلوبين', 'error'); return;
  }

  try {
    if (id) await api('/menu/' + id, 'PUT', body);
    else    await api('/menu', 'POST', body);
    closeModal('modal-item');
    loadMenu();
    showToast(id ? 'تم التعديل' : 'تم الإضافة', 'success');
  } catch (e) { showToast(e.message, 'error'); }
}

async function deleteItem(id) {
  if (!confirm('هل تريد حذف هذا الصنف؟')) return;
  try { await api('/menu/' + id, 'DELETE'); loadMenu(); showToast('تم الحذف', 'success'); }
  catch (e) { showToast(e.message, 'error'); }
}

// ===== TAB SWITCH =====
function switchTab(tab) {
  document.getElementById('panel-manual').style.display = tab === 'manual' ? 'block' : 'none';
  document.getElementById('panel-excel').style.display  = tab === 'excel'  ? 'block' : 'none';
  document.getElementById('tab-manual').classList.toggle('active', tab === 'manual');
  document.getElementById('tab-excel').classList.toggle('active', tab === 'excel');
}

// ===== NEW ORDER =====
function openNewOrder() {
  orderItems = [];
  const sel = document.getElementById('ord-item-select');
  sel.innerHTML = '<option value="">— اختر صنف —</option>' +
    menuCache.map(m =>
      `<option value="${m.id}" data-price="${m.price}" data-name="${m.nameAr}">${m.nameAr} - ${m.price} ج</option>`
    ).join('');
  renderOrderItems();
  openModal('modal-order');
}

function addItemToOrder() {

  const sel = document.getElementById('ord-item-select');
  const opt = sel.options[sel.selectedIndex];
  if (!opt.value) return;
  const existing = orderItems.find(i => i.id === opt.value);
  if (existing) existing.qty++;
  else orderItems.push({ id: opt.value, name: opt.dataset.name, price: parseFloat(opt.dataset.price), qty: 1 });
  sel.selectedIndex = 0;
  renderOrderItems();
}

function renderOrderItems() {
  const list = document.getElementById('order-items-list');
  const fee  = parseFloat(document.getElementById('ord-fee').value) || 0;
  const type = document.getElementById('ord-type').value;
  const itemsTotal = orderItems.reduce((s, i) => s + i.price * i.qty, 0);
  const total = itemsTotal + (type === 'delivery' ? fee : 0);
  document.getElementById('order-total').textContent = total + ' ج';
  if (!orderItems.length) { list.innerHTML = ''; return; }
  list.innerHTML = orderItems.map((item, idx) => `
    <div style="display:flex;align-items:center;justify-content:space-between;background:var(--surface2);border-radius:8px;padding:8px 12px;font-size:13px">
      <span>${item.name}</span>
      <div style="display:flex;align-items:center;gap:10px">
        <button onclick="changeQty(${idx},-1)" style="background:var(--border);border:none;color:var(--text);width:22px;height:22px;border-radius:4px;cursor:pointer;font-size:14px">−</button>
        <span>${item.qty}</span>
        <button onclick="changeQty(${idx},1)"  style="background:var(--border);border:none;color:var(--text);width:22px;height:22px;border-radius:4px;cursor:pointer;font-size:14px">+</button>
        <span style="color:var(--gold)">${item.price * item.qty} ج</span>
        <button onclick="removeItem(${idx})" style="background:none;border:none;color:var(--danger);cursor:pointer;font-size:16px">×</button>
      </div>
    </div>`).join('');
}

function changeQty(idx, delta) { orderItems[idx].qty = Math.max(1, orderItems[idx].qty + delta); renderOrderItems(); }
function removeItem(idx)        { orderItems.splice(idx, 1); renderOrderItems(); }

function toggleAddress() {
  const type = document.getElementById('ord-type').value;
  document.getElementById('address-field').style.display = type === 'delivery' ? 'block' : 'none';
  renderOrderItems();
}

async function saveOrder() {
  if (!orderItems.length) { showToast('أضف صنف واحد على الأقل', 'error'); return; }
  const name  = document.getElementById('ord-name').value.trim();
  const phone = document.getElementById('ord-phone').value.trim();
  if (!name)  { showToast('ادخل اسم العميل', 'error');  return; }
  if (!phone) { showToast('ادخل رقم التليفون', 'error'); return; }

  const fee   = parseFloat(document.getElementById('ord-fee').value) || 0;
  const type  = document.getElementById('ord-type').value;
  const total = orderItems.reduce((s, i) => s + i.price * i.qty, 0) + (type === 'delivery' ? fee : 0);

  const body = {
    customer: {
      name:    name,
      phone:   phone,
      address: document.getElementById('ord-address')?.value.trim() || '',
    },
    type,
    items: orderItems.map(i => ({
      menuItem: i.id,
      name:     i.name,
      price:    i.price,
      quantity: i.qty,
    })),
    totalAmount: total,
    deliveryFee: type === 'delivery' ? fee : 0,
    notes:       document.getElementById('ord-notes')?.value.trim() || '',
  };

  const currentToken = token || localStorage.getItem('km_token');
  if (!currentToken) { showToast('انتهت الجلسة، سجل دخول مجدداً', 'error'); doLogout(); return; }
  token = currentToken;

  try {
    const d = await api('/orders', 'POST', body);
    closeModal('modal-order');
    loadOrdersSection();
    showToast(`✅ تم إنشاء ${d.order.orderNumber} بنجاح`, 'success');
  } catch (e) { showToast(e.message, 'error'); }
}

// ===== CUSTOMERS =====
async function loadCustomers() {
  const search = document.getElementById('customer-search')?.value || '';
  try {
    const d = await api('/customers?search=' + search);
    const tbody = document.getElementById('customers-body');
    if (!d.customers.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state"><div class="icon">👥</div><p>لا يوجد عملاء</p></td></tr>';
      return;
    }
    tbody.innerHTML = d.customers.map(c => `
      <tr>
        <td><strong>${c.name}</strong></td>
        <td dir="ltr">${c.phone}</td>
        <td>${c.totalOrders}</td>
        <td><strong>${c.totalSpent.toLocaleString('ar-EG')} ج</strong></td>
        <td><span class="badge ${c.isBlocked ? 'badge-cancelled' : 'badge-delivered'}">${c.isBlocked ? 'محظور' : 'نشط'}</span></td>
        <td>
          ${currentUser.role === 'admin'
            ? `<button class="btn btn-${c.isBlocked ? 'success' : 'danger'} btn-sm"
                onclick="toggleBlock('${c._id}', ${!c.isBlocked})">${c.isBlocked ? 'رفع الحظر' : 'حظر'}</button>`
            : '—'}
        </td>
      </tr>`).join('');
  } catch (e) {}
}

async function toggleBlock(id, val) {
  try {
    await api('/customers/' + id, 'PUT', { isBlocked: val });
    showToast(val ? 'تم حظر العميل' : 'تم رفع الحظر', 'success');
    loadCustomers();
  } catch (e) { showToast(e.message, 'error'); }
}

// ===== REPORTS =====
async function loadReports() {
  try {
    const [dash, top] = await Promise.all([api('/reports/dashboard'), api('/reports/top-items')]);
    const s = dash.stats;
    const byType = {}, byStatus = {};
    s.ordersByType.forEach(t => byType[t._id] = t.count);
    s.ordersByStatus.forEach(t => byStatus[t._id] = t.count);
    document.getElementById('rep-delivery').textContent  = byType['delivery']  || 0;
    document.getElementById('rep-pickup').textContent    = byType['pickup']    || 0;
    document.getElementById('rep-dine').textContent      = byType['dine-in']   || 0;
    document.getElementById('rep-cancelled').textContent = byStatus['cancelled'] || 0;
    const tbody = document.getElementById('top-items-body');
    if (!top.topItems.length) {
      tbody.innerHTML = '<tr><td colspan="3" class="empty-state"><p>لا توجد بيانات</p></td></tr>';
      return;
    }
    tbody.innerHTML = top.topItems.map((item, i) => `
      <tr>
        <td><strong>#${i+1}</strong> ${item._id}</td>
        <td>${item.totalQuantity} وحدة</td>
        <td><strong>${item.totalRevenue.toLocaleString('ar-EG')} ج</strong></td>
      </tr>`).join('');
  } catch (e) {}
}

// ===== EXCEL EXPORT =====
async function exportMenu() {
  if (!window.XLSX) {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
    document.head.appendChild(s);
    await new Promise(r => s.onload = r);
  }
  try {
    const [menuRes, printersRes] = await Promise.all([api('/menu'), api('/printers')]);
    const printers = printersRes.printers || [];
    const printerMap = {};
    printers.forEach(p => { printerMap[p.id] = p.name; });
    const rows = menuRes.items.map(i => ({
      nameAr:          i.nameAr,
      name:            i.name,
      sku:             i.sku             || '',
      price:           i.price,
      corporatePrice:  i.corporatePrice  || '',
      category:        i.category,
      description:     i.description    || '',
      preparationTime: i.preparationTime || 15,
      printerName:     i.printerId
                         ? (printerMap[i.printerId?.id || i.printerId] || '')
                         : '',
      scanDirect: i.scanDirect ? 'true' : 'false',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Menu');
    XLSX.writeFile(wb, 'menu-export.xlsx');
    showToast('تم تصدير المنيو', 'success');
  } catch (e) { showToast('فشل التصدير', 'error'); }
}

function downloadTemplate() {
  const headers = ['nameAr','name','sku','price','corporatePrice','category',
                   'description','preparationTime','printerName','scanDirect'];
  const example = ['برجر الشيف','Chef Burger','BRG-001','89','70','أطباق رئيسية',
                   'برجر لحم مشوي','15','','true'];
  const csv = '\uFEFF' + headers.join(',') + '\n' + example.join(',');
  const a = Object.assign(document.createElement('a'), {
    href:     URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' })),
    download: 'menu-template.csv'
  });
  a.click();
}

// ===== DRAG & DROP =====
function handleDragOver(e)  { e.preventDefault(); document.getElementById('excel-drop-zone').style.cssText += '; border-color:var(--gold); background:var(--gold-dim)'; }
function handleDragLeave(e) { document.getElementById('excel-drop-zone').style.cssText += '; border-color:var(--border); background:transparent'; }
function handleDrop(e)      { e.preventDefault(); handleDragLeave(e); const file = e.dataTransfer.files[0]; if (file) processExcelFile(file); }
function handleFileSelect(e){ const file = e.target.files[0]; if (file) processExcelFile(file); }

let excelValidRows = [];

async function processExcelFile(file) {
  if (!window.XLSX) {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
    document.head.appendChild(s);
    await new Promise(r => s.onload = r);
  }
  if (!allCategories.length) {
    try { const r = await api('/categories'); allCategories = r.categories || []; } catch {}
  }
  const validCats = allCategories.map(c => c.name);
  const buffer    = await file.arrayBuffer();
  const workbook  = XLSX.read(buffer, { type: 'array' });
  const sheet     = workbook.Sheets[workbook.SheetNames[0]];
  const rows      = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  const errors = [], valid = [], preview = [];

  rows.forEach((row, i) => {
    const errs = [];
    if (!row.nameAr)                            errs.push('nameAr مطلوب');
    if (!row.name)                              errs.push('name مطلوب');
    if (!row.price || isNaN(Number(row.price))) errs.push('price يجب أن يكون رقم');
    if (!validCats.includes(row.category))      errs.push(`category غير صحيح: "${row.category}"`);
    preview.push({ ...row, status: errs.length ? '❌' : '✅' });
    if (errs.length) {
      errors.push(`سطر ${i + 2}: ${errs.join(' — ')}`);
    } else {
      valid.push({
        nameAr:          String(row.nameAr),
        name:            String(row.name),
        sku:             row.sku ? String(row.sku) : undefined,
        price:           Number(row.price),
        corporatePrice:  row.corporatePrice ? Number(row.corporatePrice) : null,
        category:        row.category,
        description:     row.description  || '',
        preparationTime: Number(row.preparationTime) || 15,
        printerId:       allPrinters.find(p => p.name === row.printerName)?.id || null,
        scanDirect:      row.scanDirect !== 'false',
      });
    }
  });

  excelValidRows = valid;
  document.getElementById('excel-preview-body').innerHTML = preview.map(r => `
    <tr style="border-top:1px solid rgba(42,42,42,0.5);">
      <td style="padding:8px 12px;">${r.nameAr}</td>
      <td style="padding:8px 12px; direction:ltr; color:var(--text-muted);">${r.sku || '—'}</td>
      <td style="padding:8px 12px;">${r.category}</td>
      <td style="padding:8px 12px; color:var(--gold);">${r.price} ج</td>
      <td style="padding:8px 12px; color:var(--text-muted);">${r.printerName || '—'}</td>
      <td style="padding:8px 12px; text-align:center;">${r.status}</td>
    </tr>`).join('');

  document.getElementById('excel-count').textContent =
    `${valid.length} صنف صالح من أصل ${rows.length}`;
  document.getElementById('excel-preview').style.display   = 'block';
  document.getElementById('excel-reset-btn').style.display = 'inline-flex';

  const errEl = document.getElementById('excel-errors');
  if (errors.length) {
    document.getElementById('excel-errors-list').innerHTML = errors.map(e => `<li>${e}</li>`).join('');
    errEl.style.display = 'block';
  } else { errEl.style.display = 'none'; }

  document.getElementById('excel-upload-btn').style.display = valid.length ? 'inline-flex' : 'none';
}

async function uploadExcel() {
  if (!excelValidRows.length) return;
  const uploadBtn   = document.getElementById('excel-upload-btn');
  const progressEl  = document.getElementById('excel-progress');
  const progressBar = document.getElementById('excel-progress-bar');
  const progressTxt = document.getElementById('excel-progress-text');
  uploadBtn.disabled = true;
  progressEl.style.display = 'block';
  try {
    const { inserted, updated, failed } = await api('/menu/bulk', 'POST', { items: excelValidRows });
    progressBar.style.width = '100%';
    progressTxt.textContent = '100%';
    showToast(`✅ جديد: ${inserted} | محدّث: ${updated} | فشل: ${failed}`, 'success');
    closeModal('modal-item');
    resetExcelUpload();
    loadMenu();
  } catch (e) { showToast('فشل الرفع: ' + e.message, 'error'); }
  uploadBtn.disabled = false;
}

function resetExcelUpload() {
  excelValidRows = [];
  document.getElementById('excel-file-input').value          = '';
  document.getElementById('excel-preview').style.display     = 'none';
  document.getElementById('excel-errors').style.display      = 'none';
  document.getElementById('excel-progress').style.display    = 'none';
  document.getElementById('excel-upload-btn').style.display  = 'none';
  document.getElementById('excel-reset-btn').style.display   = 'none';
  document.getElementById('excel-progress-bar').style.width  = '0%';
  document.getElementById('excel-progress-text').textContent = '0%';
}

// ===== PERMISSIONS =====
function applyPermissions() {
  // ✅ currentUser هو variable مش function
  const user = currentUser;
  if (!user) return;

  const p       = user.permissions || {};
  const isAdmin = user.role === 'admin' || user.role === 'superAdmin' || p.isSuperAdmin;

  toggleNav('reports',   isAdmin || p.showReports);
  toggleNav('customers', isAdmin || p.showCustomers);
  toggleNav('users',     isAdmin || p.canAddUsers);
  toggleNav('settings',  isAdmin || p.canAccessSettings);
  toggleNav('menu',      isAdmin || p.canAddProduct || p.canEditProduct);
  toggleNav('orders',    isAdmin || p.canCreateOrder || p.canEditOrder);

  toggleEl('.admin-only[onclick*="openAddItem"]', isAdmin || p.canAddProduct);
  toggleEl('.btn-add-user',                       isAdmin || p.canAddUsers);
  toggleEl('[onclick*="cancelOrder"]',            isAdmin || p.canCancelOrder);
  toggleEl('#btn-print',                          isAdmin || p.canPrintOrder);
  toggleEl('[onclick*="changeStatus"]',           isAdmin || p.canChangeOrderStatus);
}

function toggleNav(section, show) {
  const item = document.querySelector(`.nav-item[onclick*="'${section}'"]`);
  if (item) item.style.display = show ? 'flex' : 'none';
}

function toggleEl(selector, show) {
  document.querySelectorAll(selector).forEach(el => {
    el.style.display = show ? '' : 'none';
  });
}

// ===== HELPERS =====
function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = 'show ' + type;
  setTimeout(() => t.className = '', 3000);
}

function statusLabel(s) {
  return { pending:'⏳ معلق', confirmed:'✅ مؤكد', preparing:'👨‍🍳 يتحضر',
           ready:'🔔 جاهز', delivered:'✔ تم التوصيل', cancelled:'❌ ملغي' }[s] || s;
}
function typeLabel(t) {
  return { delivery:'🚗 توصيل', pickup:'🏃 استلام', 'dine-in':'🍽️ صالة' }[t] || t;
}
function timeAgo(date) {
  const diff = Date.now() - new Date(date);
  if (diff < 60000)    return 'الآن';
  if (diff < 3600000)  return Math.floor(diff / 60000)   + ' د';
  if (diff < 86400000) return Math.floor(diff / 3600000)  + ' س';
  return Math.floor(diff / 86400000) + ' يوم';
}

// Close modals on backdrop click
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.classList.remove('open'); });
});