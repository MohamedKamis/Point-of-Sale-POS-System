// ============================================================
//  zones.api.js  —  Delivery Zones Frontend API
//  كل الـ API calls الخاصة بالمناطق
// ============================================================

const ZONES_BASE = '/zones';  // ملاحظة: api بتضيف الـ base تلقائياً

// ─── Toast helper (يستخدم نظام الـ toast الموجود عندك) ──
function _zToast(msg, type = 'success') {
  if (typeof showToast === 'function') {
    showToast(msg, type);
  } else {
    console[type === 'error' ? 'error' : 'log'](msg);
  }
}

// ============================================================
//  1. GET ALL ZONES
// ============================================================
async function zonesGetAll(isActive) {
  try {
    let url = ZONES_BASE;
    if (isActive !== undefined) {
      url += `?isActive=${isActive}`;
    }
    const data = await api(url);  // ← استخدم الـ api helper
    console.log(data);
    return data.zones;
    
  } catch (err) {
    console.error('zonesGetAll error:', err);
    _zToast(err.message, 'error');
    return [];
  }
}

// ============================================================
//  2. GET ZONE BY ID
// ============================================================
async function zonesGetById(id) {
  try {
    const data = await api(`${ZONES_BASE}/${id}`);
    return data.zone;
  } catch (err) {
    console.error('zonesGetById error:', err);
    _zToast(err.message, 'error');
    return null;
  }
}

// ============================================================
//  3. GET STATS
// ============================================================
async function zonesGetStats() {
  try {
    const data = await api(`${ZONES_BASE}/stats`);
    return data.stats;
  } catch (err) {
    console.error('zonesGetStats error:', err);
    _zToast(err.message, 'error');
    return null;
  }
}

// ============================================================
//  4. CREATE ZONE
// ============================================================
async function zonesCreate(payload) {
  try {
    const data = await api(ZONES_BASE, 'POST', payload);
    _zToast(`✅ تم إضافة المنطقة "${data.zone.name}" بنجاح`);
    return data.zone;
  } catch (err) {
    console.error('zonesCreate error:', err);
    _zToast(err.message, 'error');
    return null;
  }
}

// ============================================================
//  5. UPDATE ZONE
// ============================================================
async function zonesUpdate(id, payload) {
  try {
    const data = await api(`${ZONES_BASE}/${id}`, 'PUT', payload);
    _zToast(`✅ تم تحديث المنطقة "${data.zone.name}" بنجاح`);
    return data.zone;
  } catch (err) {
    console.error('zonesUpdate error:', err);
    _zToast(err.message, 'error');
    return null;
  }
}

// ============================================================
//  6. TOGGLE ACTIVE
// ============================================================
async function zonesToggle(id) {
  try {
    const data = await api(`${ZONES_BASE}/${id}/toggle`, 'PATCH');
    const zone = data.zone;
    _zToast(`${zone.isActive ? '✅ تم تفعيل' : '⏸ تم تعطيل'} المنطقة "${zone.name}"`);
    return zone;
  } catch (err) {
    console.error('zonesToggle error:', err);
    _zToast(err.message, 'error');
    return null;
  }
}

// ============================================================
//  7. DELETE ZONE
// ============================================================
async function zonesDelete(id, name = '') {
  const confirmed = confirm(`هل تريد حذف المنطقة "${name}"؟\nلا يمكن التراجع عن هذا الإجراء.`);
  if (!confirmed) return false;

  try {
    await api(`${ZONES_BASE}/${id}`, 'DELETE');
    _zToast(`🗑 تم حذف المنطقة "${name}" بنجاح`);
    return true;
  } catch (err) {
    console.error('zonesDelete error:', err);
    _zToast(err.message, 'error');
    return false;
  }
}

// ============================================================
//  UI FUNCTIONS  — الباقي كما هو لم يتغير
// ============================================================

let _zonesData      = [];
let _zStatusFilter  = 'all';
let _zSearchQuery   = '';
let _zEditId        = null;

async function loadZones() {
  _zonesData = await zonesGetAll();
  renderZonesTable();
  renderZonesStats();
}

function renderZonesTable() {
  const body = document.getElementById('zones-body');
  if (!body) return;

  const list = _zonesData.filter(z => {
    const matchSearch =
      z.name.includes(_zSearchQuery) ||
      (z.description || '').includes(_zSearchQuery);
    const matchStatus =
      _zStatusFilter === 'all' ||
      (_zStatusFilter === 'active'   &&  z.isActive) ||
      (_zStatusFilter === 'inactive' && !z.isActive);
    return matchSearch && matchStatus;
  });

  if (!list.length) {
    body.innerHTML = `<tr><td colspan="6" class="empty-state"><p>لا توجد مناطق مطابقة</p></td></tr>`;
    return;
  }

  body.innerHTML = list.map(z => `
    <tr>
      <td style="font-weight:500;">${z.name}</td>
      <td style="color:var(--text-muted);font-size:12px;">${z.description || '—'}</td>
      <td style="font-weight:500;color:#0F6E56;">${z.price} ج.م</td>
      <td style="font-size:12px;color:var(--text-muted);">${z.eta || '—'}</td>
      <td>
        <span style="display:inline-flex;align-items:center;gap:5px;font-size:12px;
                     font-weight:500;padding:3px 10px;border-radius:99px;
                     background:${z.isActive ? '#E1F5EE' : '#F1EFE8'};
                     color:${z.isActive ? '#085041' : '#5F5E5A'};">
          <span style="width:6px;height:6px;border-radius:50%;display:inline-block;
                       background:${z.isActive ? '#1D9E75' : '#888780'};"></span>
          ${z.isActive ? 'نشط' : 'معطل'}
        </span>
      </td>
      <td>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-sm" onclick="zOpenEdit(${z.id})" title="تعديل">✏️</button>
          <button class="btn btn-sm" onclick="zHandleToggle(${z.id})" title="${z.isActive ? 'تعطيل' : 'تفعيل'}">
            ${z.isActive ? '⏸' : '▶'}
          </button>
          <button class="btn btn-sm" style="color:#E24B4A;border-color:#E24B4A;"
                  onclick="zHandleDelete(${z.id}, '${z.name}')" title="حذف">🗑</button>
        </div>
      </td>
    </tr>
  `).join('');
}

function renderZonesStats() {
  const active   = _zonesData.filter(z =>  z.isActive).length;
  const inactive = _zonesData.filter(z => !z.isActive).length;

  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set('stat-total',    _zonesData.length);
  set('stat-active',   active);
  set('stat-inactive', inactive);
}

function filterZones(query) {
  _zSearchQuery = query;
  renderZonesTable();
}

function filterZoneStatus(status) {
  _zStatusFilter = status;
  ['all', 'active', 'inactive'].forEach(s => {
    const btn = document.getElementById(`zfil-${s}`);
    if (btn) btn.className = 'btn btn-sm' + (s === status ? ' btn-primary' : '');
  });
  renderZonesTable();
}

function zOpenEdit(id) {
  const z = _zonesData.find(x => x.id === id);
  if (!z) return;

  _zEditId = id;

  const set = (elId, val) => { const el = document.getElementById(elId); if (el) el.value = val ?? ''; };
  set('z-name',        z.name);
  set('z-price',       z.price);
  set('z-eta',         z.eta);
  set('z-min-order',   z.minOrder);
  set('z-desc',        z.description);
  set('z-night-price', z.nightPrice);
  set('z-max-orders',  z.maxOrders);

  const activeEl = document.getElementById('z-active');
  if (activeEl) {
    activeEl.checked = z.isActive;
    zUpdateStatus(activeEl);
  }

  const title = document.getElementById('zone-form-title');
  if (title) title.textContent = `تعديل منطقة: ${z.name}`;

  switchZoneTab('add');
}

async function zHandleToggle(id) {
  const zone = await zonesToggle(id);
  if (!zone) return;
  const idx = _zonesData.findIndex(z => z.id === id);
  if (idx > -1) _zonesData[idx] = zone;
  renderZonesTable();
  renderZonesStats();
}

async function zHandleDelete(id, name) {
  const ok = await zonesDelete(id, name);
  if (!ok) return;
  _zonesData = _zonesData.filter(z => z.id !== id);
  renderZonesTable();
  renderZonesStats();
}

async function zSubmitForm() {
  const name  = document.getElementById('z-name')?.value.trim();
  const price = document.getElementById('z-price')?.value;

  if (!name) {
    _zToast('اسم المنطقة مطلوب', 'error');
    return;
  }
  if (!price || isNaN(parseFloat(price))) {
    _zToast('سعر التوصيل مطلوب', 'error');
    return;
  }

  const payload = {
    name,
    price:       parseFloat(price),
    description: document.getElementById('z-desc')?.value.trim()        || null,
    eta:         document.getElementById('z-eta')?.value                 || null,
    minOrder:    parseFloat(document.getElementById('z-min-order')?.value)  || 0,
    nightPrice:  parseFloat(document.getElementById('z-night-price')?.value) || null,
    maxOrders:   parseInt(document.getElementById('z-max-orders')?.value)    || null,
    isActive:    document.getElementById('z-active')?.checked ?? true,
  };

  let result;
  if (_zEditId) {
    result = await zonesUpdate(_zEditId, payload);
    if (result) {
      const idx = _zonesData.findIndex(z => z.id === _zEditId);
      if (idx > -1) _zonesData[idx] = result;
    }
  } else {
    result = await zonesCreate(payload);
    if (result) _zonesData.push(result);
  }

  if (!result) return;

  zResetForm();
  renderZonesTable();
  renderZonesStats();
}

function zResetForm() {
  _zEditId = null;

  ['z-name','z-price','z-eta','z-min-order','z-desc','z-night-price','z-max-orders']
    .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });

  const activeEl = document.getElementById('z-active');
  if (activeEl) {
    activeEl.checked = true;
    zUpdateStatus(activeEl);
  }

  const title = document.getElementById('zone-form-title');
  if (title) title.textContent = 'إضافة منطقة جديدة';

  switchZoneTab('list');
}

function zUpdateStatus(cb) {
  const on = cb.checked;

  const badge = document.getElementById('zstatus-badge');
  const dot   = document.getElementById('zstatus-dot');
  const text  = document.getElementById('zstatus-text');
  const knob  = document.getElementById('z-knob');

  if (badge) {
    badge.style.background = on ? '#e6f4ee' : '#F1EFE8';
    badge.style.color      = on ? '#1a7a4a' : '#5F5E5A';
  }
  if (dot)  dot.style.background    = on ? '#1D9E75' : '#888780';
  if (text) text.textContent        = on ? 'نشط' : 'معطل';
  if (knob) knob.style.transform    = on ? 'translateX(-18px)' : '';
}

function switchZoneTab(tab) {
  const panels = { list: 'zpanel-list', add: 'zpanel-add' };
  Object.entries(panels).forEach(([key, panelId]) => {
    const panel = document.getElementById(panelId);
    const tabEl = document.getElementById(`ztab-${key}`);
    if (panel) panel.style.display = key === tab ? 'block' : 'none';
    if (tabEl) tabEl.className = 'modal-tab' + (key === tab ? ' active' : '');
  });

  if (tab === 'add' && !_zEditId) {
    const title = document.getElementById('zone-form-title');
    if (title) title.textContent = 'إضافة منطقة جديدة';
  }
}

async function initZones() {
  await loadZones();
  switchZoneTab('list');
}