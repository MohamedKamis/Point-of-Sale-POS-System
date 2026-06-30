// ===== deliveryOrders.js =====
let deliveryOrdersData = [];
let deliverySelectedOrders = new Set();
let deliverySortKey = 'createdat';
let deliverySortDir = 'desc';
let currentFocusedRow = null;
let currentDetailsOrder = null;
let detailAddr=null; 
let detailUser =null
let updatedCount = 0;
// ─── فتح الشاشة ─────────────────────────────────────────
async function openDeliveryOrders() {
  openModal('modal-delivery-orders');
  await loadDeliveryOrders();
  setupKeyboardNavigation();
}

// ─── تحميل الأوردرات من الـ API ─────────────────────────
async function loadDeliveryOrders() {
  try {
    document.getElementById('do-tbody').innerHTML = 
      `<tr><td colspan="13" class="empty-state"><p>جاري التحميل...</p></td></tr>`;

    const { orders } = await api('/orders?type=delivery');
    deliveryOrdersData = orders || [];
    
    renderDeliveryTable();
    updateDeliveryStats();
    
    // ✅ تركيز أول صف تلقائي
    setTimeout(() => {
      const firstRow = document.querySelector('#do-tbody tr.do-row');
      if (firstRow) {
        moveFocus(0, document.querySelectorAll('#do-tbody tr.do-row'));
      }
    }, 100);

  } catch (e) {
    showToast('فشل تحميل الأوردرات: ' + e.message, 'error');
  }
}

// ─── إعداد التنقل بالكيبورد ────────────────────────────
function setupKeyboardNavigation() {
  const modal = document.getElementById('modal-delivery-orders');
  modal.addEventListener('keydown', handleKeyboard);
  
  modal.addEventListener('click', function(e) {
    if (e.target.classList.contains('modal-overlay') || e.target.classList.contains('modal-close')) {
      clearKeyboardFocus();
      deliverySelectedOrders.clear();
      doUpdateBulkBar();
    }
  });
}

function handleKeyboard(e) {
  const rows = document.querySelectorAll('#do-tbody tr.do-row');
  if (!rows.length) return;

  const currentIndex = currentFocusedRow ? 
    Array.from(rows).indexOf(currentFocusedRow) : 0;

  let newIndex = currentIndex;

  switch(e.key) {
    case 'ArrowUp':
      e.preventDefault();
      newIndex = currentIndex > 0 ? currentIndex - 1 : 0;
      break;
    
    case 'ArrowDown':
      e.preventDefault();
      newIndex = currentIndex < rows.length - 1 ? currentIndex + 1 : rows.length - 1;
      break;
    
    case 'Enter':
    case ' ':
      e.preventDefault();
      if (currentFocusedRow) {
        const checkbox = currentFocusedRow.querySelector('.do-cb');
        if (checkbox) {
          checkbox.checked = !checkbox.checked;
          checkbox.onchange();
        }
      }
      return;
      
    case 'Escape':
      e.preventDefault();
      doCloseDetails();
      clearKeyboardFocus();
      return;
      
    default:
      return;
  }

  moveFocus(newIndex, rows);
}

// ─── تحريك التركيز (الدالة الأساسية والمحسّنة) ──────────
function moveFocus(index, rows) {
  clearKeyboardFocus();
  currentFocusedRow = rows[index];
  
  // ✅ إضافة التركيز البصري
  currentFocusedRow.classList.add('do-row-focus');
  currentFocusedRow.focus();
  
  // ✅ Scroll ناعم للصف المركز
  currentFocusedRow.scrollIntoView({ 
    behavior: 'smooth', 
    block: 'center' 
  });

  // ✅ تحديث شريط المعلومات
//   updateCurrentOrderInfo(parseInt(currentFocusedRow.dataset.orderId));
}

// ─── تحديث معلومات الأوردر الحالي ─────────────────────
// function updateCurrentOrderInfo(orderId) {
//   const order = deliveryOrdersData.find(o => o.id === orderId);
// //   const currentInfo = document.getElementById('do-current-info');
// //   const currentBar = document.getElementById('do-current-order');
  
//   if (currentInfo && currentBar && order) {
//     currentInfo.innerHTML = `
//       <strong>#${order.ordernumber || orderId}</strong> 
//       | <span style="color:var(--text-muted);">${(order.customer||{}).name || '—'}</span>
//     `;
//     currentBar.style.display = 'inline-flex';
//   }
// }

function clearKeyboardFocus() {
  if (currentFocusedRow) {
    currentFocusedRow.classList.remove('do-row-focus');
    currentFocusedRow = null;
  }
  const currentBar = document.getElementById('do-current-order');
  if (currentBar) currentBar.style.display = 'none';
}

// ─── Stats Bar ───────────────────────────────────────────
function updateDeliveryStats() {
  const d = deliveryOrdersData;
  document.getElementById('do-cnt-kitchen').textContent  = d.filter(o => o.status === 'preparing').length;
  document.getElementById('do-cnt-ready').textContent    = d.filter(o => o.status === 'ready').length;
  document.getElementById('do-cnt-printed').textContent  = d.filter(o => o.status === 'delivered' && !o.ispaid).length;
  document.getElementById('do-cnt-paid').textContent     = d.filter(o => o.ispaid).length;
  document.getElementById('do-cnt-pending').textContent  = d.filter(o => o.status === 'pending').length;
  document.getElementById('do-total-amount').textContent =
    d.filter(o => !o.ispaid).reduce((s, o) => s + parseFloat(o.totalamount || 0), 0).toFixed(0) + ' ج';
}

// ─── Render الجدول ───────────────────────────────────────
function renderDeliveryTable() {
  const search      = (document.getElementById('do-search')?.value || '').toLowerCase();
  const statusF     = document.getElementById('do-filter-status')?.value || '';
  const staffF      = document.getElementById('do-filter-staff')?.value  || '';
  const sortDirSel  = document.getElementById('do-sort-dir')?.value || deliverySortDir;

  let data = deliveryOrdersData.filter(o => {
    const c = o.customer || {};
    if (statusF && o.status !== statusF && !(statusF === 'paid' && o.ispaid)) return false;
    if (staffF  && String(o.assignedto) !== staffF) return false;
    if (search) {
      const hay = `${c.name||''} ${c.phone||''} ${c.address||''} ${o.ordernumber||''}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  data.sort((a, b) => {
    let va, vb;
    if (deliverySortKey === 'seq')     { va = a.id;            vb = b.id; }
    else if (deliverySortKey === 'inv') { va = a.ordernumber;   vb = b.ordernumber; }
    else                               { va = a.createdat;      vb = b.createdat; }
    const dir = sortDirSel === 'asc' ? 1 : -1;
    return va > vb ? dir : -dir;
  });

  const tbody = document.getElementById('do-tbody');
  if (!data.length) {
    tbody.innerHTML = `<tr><td colspan="13" class="empty-state"><p>لا توجد أوردرات</p></td></tr>`;
    document.getElementById('do-shown-count').textContent = '0';
    clearKeyboardFocus();
    return;
  }

  document.getElementById('do-shown-count').textContent = data.length;

  const STATUS_LABEL = { pending:'معلق', confirmed:'مؤكد', preparing:'مطبخ', ready:'جاهز', delivered:'تم التوصيل', cancelled:'ملغي' };
  const STATUS_CLASS = { pending:'badge-pending', confirmed:'badge-confirmed', preparing:'badge-preparing', ready:'badge-ready', delivered:'badge-delivered', cancelled:'badge-cancelled' };

  tbody.innerHTML = data.map(o => {
    const c       = o.customer || {};
    const timings = o.timings  || {};
    const recvTime = timings.orderedat  ? new Date(timings.orderedat).toLocaleTimeString('ar', {hour:'2-digit', minute:'2-digit'}) : '—';
    const payTime  = o.paidat           ? new Date(o.paidat).toLocaleTimeString('ar', {hour:'2-digit', minute:'2-digit'})          : '—';
    const statusLabel = o.ispaid ? 'مدفوع' : (STATUS_LABEL[o.status] || o.status);
    const statusClass = o.ispaid ? 'badge-delivered' : (STATUS_CLASS[o.status] || '');

    return `
      <tr class="do-row ${deliverySelectedOrders.has(o.id) ? 'do-selected' : ''}" 
          tabindex="0" data-order-id="${o.id}">
        <td><input type="checkbox" class="do-cb" data-id="${o.id}"
          ${deliverySelectedOrders.has(o.id) ? 'checked' : ''}
          onchange="doToggleRow(this)" style="width:14px;height:14px;accent-color:var(--gold);cursor:pointer;"/></td>
        <td style="color:var(--text-muted);font-size:12px">#${o.id}</td>
        <td style="color:var(--gold);font-weight:600;font-size:12px">${o.ordernumber || '—'}</td>
        <td style="color:var(--text-muted);font-size:12px">${o.casherid || '—'}</td>
        <td><strong style="font-size:13px">${c.name || '—'}</strong></td>
        <td dir="ltr" style="color:var(--text-muted);font-size:12px">${c.phone || '—'}</td>
        <td style="color:var(--text-muted);font-size:12px;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"
          title="${c.address || ''}">${c.address || '—'}</td>
        <td style="color:var(--gold);font-weight:600">${parseFloat(o.totalamount || 0).toFixed(0)} ج</td>
        <td><span class="badge badge-delivery" style="font-size:11px">${o.paymentmethod || 'كاش'}</span></td>
        <td style="color:var(--text-muted);font-size:12px">${recvTime}</td>
        <td style="color:var(--text-muted);font-size:12px">${payTime}</td>
        <td style="font-size:12px">${o.deliverystaff || '—'}</td>
        <td><span class="badge ${statusClass}" style="font-size:11px">${statusLabel}</span></td>
        <td><button class="do-act-btn" onclick="openExistingOrder(${o.id});" title="تعديل">
      ✏️ فتح
    </button></td>
      </tr>`;
  }).join('');

  // ✅ إضافة event listeners للصفوف
  document.querySelectorAll('.do-row').forEach((row, index) => {
    row.addEventListener('focus', () => {
      clearKeyboardFocus();
      currentFocusedRow = row;
      row.classList.add('do-row-focus');
    //   updateCurrentOrderInfo(parseInt(row.dataset.orderId));
    });
    
    row.addEventListener('dblclick', () => {
      doShowDetails(parseInt(row.dataset.orderId));
    });
  });

  // إعادة التركيز للصف الأول إذا كان موجود
  if (currentFocusedRow && !document.querySelector('.do-row[data-order-id="' + currentFocusedRow.dataset.orderId + '"]')) {
    clearKeyboardFocus();
  }
}

// باقي الدوال (نفسها بدون تغيير كبير)
function doToggleAll(cb) {
  document.querySelectorAll('.do-cb').forEach(el => {
    el.checked = cb.checked;
    const id = parseInt(el.dataset.id);
    cb.checked ? deliverySelectedOrders.add(id) : deliverySelectedOrders.delete(id);
  });
  doUpdateBulkBar();
}

function doToggleRow(cb) {
  const id = parseInt(cb.dataset.id);
  cb.checked ? deliverySelectedOrders.add(id) : deliverySelectedOrders.delete(id);
  doUpdateBulkBar();
}

function doUpdateBulkBar() {
  const bar = document.getElementById('do-bulk-bar');
  if (!bar) return;
  
  if (deliverySelectedOrders.size > 0) {
    bar.style.display = 'flex';
    document.getElementById('do-bulk-count').textContent = deliverySelectedOrders.size;
  } else {
    bar.style.display = 'none';
  }
}

function doSetSort(key, btn) {
  deliverySortKey = key;
  document.querySelectorAll('.do-sort-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderDeliveryTable();
}

function doFilterStatus(s) {
  const sel = document.getElementById('do-filter-status');
  if (sel) sel.value = s;
  renderDeliveryTable();
}

// باقي الـ Actions...
async function doShowDetails(id) {
  const order = deliveryOrdersData.find(o => o.id === id);
  if (!order) return;

  currentDetailsOrder = order;
  document.getElementById('do-details-title').textContent = `أوردر #${order.ordernumber}`;
  
  // باقي كود التفاصيل...
  // (نفس الكود السابق)
}

async function doPayOrder(id) {
  const o = deliveryOrdersData.find(x => x.id === id);
  if (!o || o.ispaid) return;
  
  try {
    await api(`/orders/${id}/pay`, 'POST', { paymentMethod: 'cash' });
    showToast(`✅ تم دفع أوردر #${o.ordernumber}`, 'success');
    await loadDeliveryOrders();
  } catch (e) { 
    showToast(e.message, 'error'); 
  }
}

// باقي الدوال...
async function doQuickAction(action) {
  if (!currentFocusedRow && deliverySelectedOrders.size === 0) {
    showToast('يرجى تحديد أوردر أولاً (↑↓ + Enter)', 'warning');
    return;
  }

  let orderId = currentFocusedRow ? 
    parseInt(currentFocusedRow.dataset.orderId) : 
    [...deliverySelectedOrders][0];

  switch(action) {
    case 'details': doShowDetails(orderId); break;
    case 'pay': doPayOrder(orderId); break;
    // باقي الحالات...
  }
}

async function doBulkStatus(status) {
  if (!deliverySelectedOrders.size) {
    showToast('مفيش أوردرات محددة', 'warning');
    return;
  }

  const ids = [...deliverySelectedOrders];
  const STATUS_LABEL = { 
    preparing: 'مطبخ', ready: 'جاهز', 
    delivered: 'تم التوصيل', cancelled: 'ملغي' 
  };

  try {
    const res = await api('/orders/bulk-status', 'PUT', { ids, status });
    
    showToast(`✅ ${res.message || 'تم تحديث ' + ids.length + ' أوردر → ' + STATUS_LABEL[status]}`, 'success');
    
    deliverySelectedOrders.clear();
    doUpdateBulkBar();
    await loadDeliveryOrders();

  } catch (e) {
    showToast('❌ فشل التحديث: ' + e.message, 'error');
  }
}


//==============================>>>>كود بيانات  العميل <<<<===================================

let currentCustomer = null;
let selectedAddrId = null;
let searchTimer = null;
let currentTab = 'history';
let customersCache = [];
let zonesCache = [];

// ============================================================
// ZONE SEARCH — custom dropdown
// ============================================================
const _zoneHi = {};

function zoneSearch(id) {
    const inp = document.getElementById('inp-zone-' + id);
    const drop = document.getElementById('drop-zone-' + id);
    if (!inp || !drop) return;

    const val = inp.value.trim();

    const matched = val.length === 0
        ? zonesCache
        : zonesCache.filter(z =>
            z.name.includes(val) ||
            z.name.toLowerCase().includes(val.toLowerCase())
        );

    _zoneHi[id] = -1;

    if (matched.length === 0) {
        drop.innerHTML = '<div class="zone-empty">الزون غير موجود</div>';
    } else {
        drop.innerHTML = matched.slice(0, 15).map(z => `
            <div class="zone-option" data-name="${z.name}"
                onmousedown="zonePick('${id}','${escapeHtml(z.name)}')">
                <span>${escapeHtml(z.name)}</span>
                <span class="z-price">${z.price} ج · ${z.eta || '30-45 د'}</span>
            </div>
        `).join('');
    }

    drop.classList.add('open');

    const exact = zonesCache.find(z => z.name === val);
    if (exact) zoneShowInfo(id, exact);
    else zoneHideInfo(id);
}

function zonePick(id, name) {
    const inp = document.getElementById('inp-zone-' + id);
    if (inp) inp.value = name;
    zoneClose(id);
    const zone = zonesCache.find(z => z.name === name);
    if (zone) zoneShowInfo(id, zone);
    if (typeof updateOrderSummary === 'function') updateOrderSummary();
}

function zoneClose(id) {
    const drop = document.getElementById('drop-zone-' + id);
    if (drop) drop.classList.remove('open');
}

function zoneKey(e, id) {
    const drop = document.getElementById('drop-zone-' + id);
    const items = drop ? drop.querySelectorAll('.zone-option') : [];
    if (!items.length) return;

    if (e.key === 'ArrowDown') {
        _zoneHi[id] = Math.min((_zoneHi[id] ?? -1) + 1, items.length - 1);
    } else if (e.key === 'ArrowUp') {
        _zoneHi[id] = Math.max((_zoneHi[id] ?? 0) - 1, 0);
    } else if (e.key === 'Enter' && _zoneHi[id] >= 0) {
        zonePick(id, items[_zoneHi[id]].dataset.name);
        e.preventDefault(); return;
    } else if (e.key === 'Escape') {
        zoneClose(id); return;
    } else { return; }

    items.forEach((el, i) => el.classList.toggle('highlighted', i === _zoneHi[id]));
    e.preventDefault();
}

function zoneShowInfo(id, z) {
    const bar = document.getElementById('info-zone-' + id);
    if (!bar) return;
    bar.innerHTML = `
        <span class="z-dot"></span>
        رسوم توصيل: <strong style="color:var(--gold);">${z.price} ج</strong>
        ${z.night_price ? ` | ليلي: ${z.night_price} ج` : ''}
        &nbsp;· ${z.eta || '30-45 دقيقة'}
        ${z.min_order > 0 ? ` · الحد الأدنى: ${z.min_order} ج` : ''}
        ${z.description ? ` · ${z.description}` : ''}
    `;
    bar.style.display = 'flex';
}

function zoneHideInfo(id) {
    const bar = document.getElementById('info-zone-' + id);
    if (bar) bar.style.display = 'none';
}

function getZoneName(id) {
    return document.getElementById('inp-zone-' + id)?.value || '';
}

// ============================================================
// API — تحميل الزونات
// ============================================================
async function loadZonesFromAPI() {
    try {
        const zones = await zonesGetAll(true);  // ← بدل api('/zones?isActive=true')
        
        if (Array.isArray(zones)) {
            zonesCache = zones.map(z => ({
                name: z.name,
                price: z.price,
                night_price: z.nightPrice || null,
                eta: z.eta || '',
                min_order: z.minOrder || 0,
                description: z.description || '',
            }));
            console.log(`تم تحميل ${zonesCache.length} زون`);
            return zonesCache;
        } else {
            throw new Error('بيانات الزونات غير صحيحة');
        }
    } catch (e) {
        console.error('فشل تحميل المناطق:', e);
        showToast('فشل تحميل مناطق التوصيل', 'error');
        zonesCache = [];
        return [];
    }
}
// ============================================================
// فتح / إغلاق الوحدة
// ============================================================
function closeCustomersModule() {
    const modal = document.getElementById('module-customers');
    if (modal) modal.style.display = 'none';

    const orderTypeScreen = document.getElementById('order-type-screen');
    if (orderTypeScreen) orderTypeScreen.style.display = 'block';

    currentCustomer = null;
    selectedAddrId = null;
    hideAllStates();
}

async function openCustomersModule() {
    const modal = document.getElementById('module-customers');
    if (modal) modal.style.display = 'flex';

    const orderTypeScreen = document.getElementById('order-type-screen');
    if (orderTypeScreen) orderTypeScreen.style.display = 'none';

    showState('loading');

    try {
        await loadZonesFromAPI();
        await loadCustomersFromAPI();
        hideAllStates();
        showState('empty');
        renderCustomersList('');
    } catch (error) {
        console.error('خطأ في تحميل البيانات:', error);
        showToast('فشل تحميل البيانات', 'error');
        hideAllStates();
        showState('empty');
    }
}

// ============================================================
// تحميل العملاء
// ============================================================
async function loadCustomersFromAPI(searchTerm = '') {
    try {
        let url = '/customers';
        if (searchTerm) url += `?search=${encodeURIComponent(searchTerm)}`;
        const data = await api(url);
        if (data.success && data.customers) {
            customersCache = data.customers;
            return customersCache;
        }
        return [];
    } catch (e) {
        console.error('فشل تحميل العملاء:', e);
        return [];
    }
}

// ============================================================
// البحث عن عميل بالتليفون
// ============================================================
async function searchCustomer(phone) {
    try {
        const data = await api(`/customers?search=${phone}`);
        if (data.success && data.customers.length > 0) {
            currentCustomer = data.customers[0];
            setTag('موجود', 'rgba(76,175,125,.15)', 'var(--green)');
            hideAllStates();
            renderExistingCustomer();
            showState('existing-customer');
            updateRightPanel(currentCustomer);
        } else {
            currentCustomer = null;
            setTag('جديد', 'rgba(212,168,83,.15)', 'var(--gold)');
            hideAllStates();
            showState('new-customer');
            updateRightPanel(null);
        }
    } catch (e) {
        console.error('خطأ في البحث:', e);
        showToast('فشل البحث عن العميل', 'error');
        hideAllStates();
        showState('empty');
    }
}

function onPhoneInput(inp) {
    const v = inp.value.replace(/\D/g, '');
    inp.value = v;
    clearTimeout(searchTimer);
    hideAllStates();

    if (v.length < 11) {
        showState('empty');
        currentCustomer = null;
        updateRightPanel(null);
        return;
    }

    showState('loading');
    searchTimer = setTimeout(() => searchCustomer(v), 600);
}

function hideAllStates() {
    ['empty', 'loading', 'new-customer', 'existing-customer'].forEach(s => {
        const el = document.getElementById(`state-${s}`);
        if (el) el.style.display = 'none';
    });
}

function showState(state) {
    const el = document.getElementById(`state-${state}`);
    if (el) el.style.display = 'block';
}

function setTag(text, bg, color) {
    const tag = document.getElementById('customer-tag');
    if (tag) {
        tag.style.display = 'inline-flex';
        tag.textContent = text;
        tag.style.background = bg;
        tag.style.color = color;
    }
}

// ============================================================
// قائمة العملاء
// ============================================================
async function renderCustomersList(searchTerm = '') {
    let customers = customersCache;

    if (searchTerm && searchTerm.length > 0) {
        const s = searchTerm.toLowerCase();
        customers = customers.filter(c =>
            c.name.toLowerCase().includes(s) ||
            c.phone.includes(searchTerm) ||
            (c.phone2 && c.phone2.includes(searchTerm))
        );
    }

    const container = document.getElementById('customers-list');
    if (!container) return;

    if (customers.length === 0) {
        container.innerHTML = '<div style="padding:20px;text-align:center;color:var(--muted);">🚫 لا يوجد عملاء</div>';
        return;
    }

    container.innerHTML = customers.map(c => `
        <div class="customer-list-item" onclick="selectCustomerFromList(${c.id})">
            <div class="customer-avatar">${escapeHtml(c.name.charAt(0))}</div>
            <div class="customer-info">
                <div class="customer-name">${escapeHtml(c.name)}</div>
                <div class="customer-phone">📞 ${c.phone}</div>
                ${c.phone2 ? `<div class="customer-phone2">📱 ${c.phone2}</div>` : ''}
            </div>
            <div class="customer-stats">
                <div class="stat-badge">📦 ${c.totalOrders || 0}</div>
                <div class="stat-badge">💰 ${(c.totalSpent || 0).toLocaleString()}</div>
            </div>
        </div>
    `).join('');
}

async function selectCustomerFromList(customerId) {
    showState('loading');
    try {
        const data = await api(`/customers/${customerId}`);
        if (data.success && data.customer) {
            currentCustomer = data.customer;
            selectedAddrId = null;
            setTag('موجود', 'rgba(76,175,125,.15)', 'var(--green)');
            hideAllStates();
            renderExistingCustomer();
            showState('existing-customer');
            updateRightPanel(currentCustomer);
        }
    } catch (e) {
        showToast(e.message, 'error');
        hideAllStates();
        showState('empty');
    }
}

// ============================================================
// عرض بيانات العميل الموجود
// ============================================================
function renderExistingCustomer() {
    if (!currentCustomer) return;

    const initials = currentCustomer.name.split(' ').slice(0, 2).map(w => w[0]).join('');

    const avatarEl = document.getElementById('cust-avatar');
    if (avatarEl) avatarEl.textContent = initials;

    const nameEl = document.getElementById('cust-name');
    if (nameEl) nameEl.textContent = currentCustomer.name;

    const phone2El = document.getElementById('cust-phone2');
    if (phone2El) {
        phone2El.textContent = currentCustomer.phone2
            ? 'رقم ثانوي: ' + currentCustomer.phone2
            : 'لا يوجد رقم ثانوي';
    }

    const statTotal = document.getElementById('stat-total');
    if (statTotal) statTotal.textContent = currentCustomer.totalOrders || 0;

    const statValue = document.getElementById('stat-value');
    if (statValue) statValue.textContent = (currentCustomer.totalSpent || 0).toLocaleString();

    const statMonth = document.getElementById('stat-month');
    if (statMonth) statMonth.textContent = '0';

    renderAddresses();
    populateOrderAddrSelect();
}

// ============================================================
// العناوين
// ============================================================
function renderAddresses() {
    const addresses = currentCustomer.addresses || [];
    const icons = { home: '🏠', work: '🏢', other: '📍' };

    const html = addresses.map(a => {
        const zoneInfo = zonesCache.find(z => z.name === a.zone);
        const detail = [
            a.building && 'عمارة ' + a.building,
            a.floor && 'دور ' + a.floor,
            a.apt && 'شقة ' + a.apt
        ].filter(Boolean).join(' — ');

        return `
            <div class="addr-item ${selectedAddrId === a.id ? 'selected' : ''}" onclick="selectAddr(${a.id})">
                <span class="addr-icon">${icons[a.type] || '📍'}</span>
                <div class="addr-text">
                    <div class="addr-name" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        ${escapeHtml(a.label)}
                        ${zoneInfo ? `<span class="zone-badge" style="font-size:10px;padding:2px 8px;background:rgba(212,168,83,.15);color:var(--gold);border-radius:12px;">${zoneInfo.name} (${zoneInfo.price}ج)</span>` : ''}
                        ${selectedAddrId === a.id ? '<span style="color:var(--gold);font-size:13px;">✓</span>' : ''}
                    </div>
                    <div class="addr-val" style="font-size:12px;color:var(--text-muted);">${escapeHtml(a.value)}${detail ? ' · ' + detail : ''}</div>
                </div>
            </div>
        `;
    }).join('');

    const addrList = document.getElementById('addr-list');
    if (addrList) {
        addrList.innerHTML = html || '<div style="padding:16px;text-align:center;color:var(--muted);">لا توجد عناوين مسجلة</div>';
    }
}

function selectAddr(id) {
    selectedAddrId = id;
    renderAddresses();
    console.log(zonesCache);
    console.log(currentCustomer.addresses.value);
    
    const a = (currentCustomer.addresses || []).find(x => x.id === id);
    if (!a) return;

    const addrSelect = document.getElementById('order-addr-select');
    if (addrSelect) addrSelect.value = id;

    const osAddr = document.getElementById('os-addr');
    if (osAddr) osAddr.textContent = currentCustomer.addresses.value;
    // تحديث حقل الزون الجديد
    const zoneInp = document.getElementById('inp-zone-order');
    if (zoneInp) zoneInp.value = a.zone || '';

    const buildingInput = document.getElementById('order-building');
    if (buildingInput) buildingInput.value = a.building || '';

    const floorInput = document.getElementById('order-floor');
    if (floorInput) floorInput.value = a.floor || '';

    const aptInput = document.getElementById('order-apt');
    if (aptInput) aptInput.value = a.apt || '';

    // عرض معلومات الزون
    const zone = zonesCache.find(z => z.name === (a.zone || ''));
    if (zone) zoneShowInfo('order', zone);
    else zoneHideInfo('order');

    updateOrderSummary();
}

function populateOrderAddrSelect() {
    const sel = document.getElementById('order-addr-select');
    if (!sel) return;

    sel.innerHTML = '<option value="">-- اختر العنوان --</option>';
    
    (currentCustomer.addresses || []).forEach(a => {
        const zoneInfo = zonesCache.find(z => z.name === a.zone);
        const opt = document.createElement('option');
        opt.value = a.id;
        opt.textContent = `${a.label} — ${a.value.substring(0, 40)}${zoneInfo ? ` (${zoneInfo.name})` : ''}`;
        sel.appendChild(opt);
    });
}

function onOrderAddrChange() {
    const val = document.getElementById('order-addr-select')?.value;
    const newAddrWrap = document.getElementById('order-new-addr-wrap');

    if (val === 'new') {
        // إظهار حقل العنوان الجديد
        if (newAddrWrap) newAddrWrap.style.display = 'block';
        selectedAddrId = null;
        // مسح حقل الزون
        const zoneInp = document.getElementById('inp-zone-order');
        if (zoneInp) zoneInp.value = '';
        zoneHideInfo('order');
        updateOrderSummary();
    } else {
        // إخفاء حقل العنوان الجديد
        if (newAddrWrap) newAddrWrap.style.display = 'none';
        const id = parseInt(val);
        if (id) selectAddr(id);
    }
}

function populateOrderAddrSelect() {
    const sel = document.getElementById('order-addr-select');
    if (!sel) return;

    sel.innerHTML = '<option value="">-- اختر العنوان --</option>';
    sel.innerHTML += '<option value="new">✏️ عنوان جديد</option>';  // ← ثابتة

    (currentCustomer.addresses || []).forEach(a => {
        const zoneInfo = zonesCache.find(z => z.name === a.zone);
        const opt = document.createElement('option');
        opt.value = a.id;
        opt.textContent = `${a.label} — ${a.value.substring(0, 40)}${zoneInfo ? ` (${zoneInfo.name})` : ''}`;
        sel.appendChild(opt);
    });
}
// ============================================================
// ملخص الطلب
// ============================================================
function updateOrderSummary() {
    if (!currentCustomer) return;

    const zoneName = getZoneName('order');
    const addrId = parseInt(document.getElementById('order-addr-select')?.value);
    const building = document.getElementById('order-building')?.value || '';
    const floor = document.getElementById('order-floor')?.value || '';
    const apt = document.getElementById('order-apt')?.value || '';

    const zoneInfo = zonesCache.find(z => z.name === zoneName);
    const a = (currentCustomer.addresses || []).find(x => x.id === addrId);
    const box = document.getElementById('order-summary');

    if ((!zoneName && !a) || !box) {
        if (box) box.style.display = 'none';
        return;
    }

    box.style.display = 'block';

    const osName = document.getElementById('os-name');
    if (osName) osName.textContent = currentCustomer.name;

    const osZone = document.getElementById('os-zone');
    if (osZone) {
        osZone.innerHTML = zoneInfo
            ? `<span style="background:rgba(212,168,83,.15);color:var(--gold);padding:2px 8px;border-radius:12px;font-size:11px;">${zoneInfo.name}</span> — ${zoneInfo.price} ج توصيل`
            : '—';
    }

    const osAddr = document.getElementById('os-addr');
    const newAddr = document.getElementById('order-new-addr');
    const oldAddr = document.getElementById('order-addr-select');
    if (osAddr) osAddr.textContent = oldAddr.value ? oldAddr.value : newAddr.value;

    const detail = [
        building && 'عمارة ' + building,
        floor && 'دور ' + floor,
        apt && 'شقة ' + apt
    ].filter(Boolean).join(' — ');

    const detailRow = document.getElementById('os-detail-row');
    const osDetail = document.getElementById('os-detail');
    if (detail && detailRow && osDetail) {
        detailRow.style.display = 'flex';
        osDetail.textContent = detail;
        detailAddr={detail:detail,detailRow:detailRow,osDetail:osDetail}
        return detailAddr;
    } else if (detailRow) {
        detailRow.style.display = 'none';
        detailAddr={detail:undefined,detailRow:detailRow,osDetail:osDetail}
        return;
    }
}
const startOrder=async ()=>{
    console.log(detailAddr,detailUser);
    
}
// ============================================================
// حفظ عميل جديد
// ============================================================
async function saveNewCustomer() {
    const name = document.getElementById('new-name')?.value.trim();
    const addr = document.getElementById('new-addr1')?.value.trim();
    const zone = getZoneName('new');
    const phone = document.getElementById('phone1')?.value;

    if (!name || !addr) { showToast('الاسم والعنوان مطلوبان', 'error'); return; }
    if (!zone) { showToast('اختر الزون', 'error'); return; }
    if (!phone || phone.length < 11) { showToast('رقم الهاتف مطلوب (11 رقم)', 'error'); return; }

    const newCustomer = {
        name,
        phone,
        phone2: document.getElementById('new-phone2')?.value || '',
        notes: '',
        addresses: [{
            type: document.getElementById('new-addr-type')?.value || 'home',
            label: 'منزل',
            value: addr,
            zone,
            building: document.getElementById('new-building')?.value || '',
            floor: document.getElementById('new-floor')?.value || '',
            apt: document.getElementById('new-apt')?.value || '',
        }]
    };

    try {
        const data = await api('/customers', 'POST', newCustomer);
        if (data.success && data.customer) {
            currentCustomer = data.customer;
            customersCache.unshift(currentCustomer);
            await renderCustomersList();

            setTag('محفوظ', 'rgba(76,175,125,.15)', 'var(--green)');
            hideAllStates();
            renderExistingCustomer();
            showState('existing-customer');
            updateRightPanel(currentCustomer);
            showToast('تم حفظ العميل بنجاح', 'success');

            ['new-name', 'new-addr1', 'new-phone2', 'new-building', 'new-floor', 'new-apt'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = '';
            });
            // مسح حقل الزون
            const zoneInp = document.getElementById('inp-zone-new');
            if (zoneInp) zoneInp.value = '';
            zoneHideInfo('new');
        }
    } catch (e) {
        showToast(e.message, 'error');
    }
}

// ============================================================
// إضافة عنوان جديد
// ============================================================
async function addExtraAddress() {
    if (!currentCustomer) return;

    const val = document.getElementById('extra-addr-val')?.value.trim();
    const zone = getZoneName('extra');

    if (!val) { showToast('أدخل العنوان', 'error'); return; }
    if (!zone) { showToast('اختر الزون', 'error'); return; }

    const type = document.getElementById('extra-addr-type')?.value || 'home';
    const labels = { home: 'منزل', work: 'عمل', other: 'أخرى' };

    const addresses = [...(currentCustomer.addresses || []), {
        id: Date.now(),
        type,
        label: labels[type],
        value: val,
        zone,
        building: document.getElementById('extra-building')?.value || '',
        floor: document.getElementById('extra-floor')?.value || '',
        apt: document.getElementById('extra-apt')?.value || '',
    }];

    try {
        const data = await api(`/customers/${currentCustomer.id}`, 'PUT', { addresses });
        if (data.success && data.customer) {
            currentCustomer = data.customer;

            const index = customersCache.findIndex(c => c.id === currentCustomer.id);
            if (index !== -1) customersCache[index] = currentCustomer;

            ['extra-addr-val', 'extra-building', 'extra-floor', 'extra-apt'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = '';
            });
            const zoneInp = document.getElementById('inp-zone-extra');
            if (zoneInp) zoneInp.value = '';
            zoneHideInfo('extra');

            hideAddAddr();
            renderAddresses();
            populateOrderAddrSelect();
            showToast('تم إضافة العنوان بنجاح', 'success');
        }
    } catch (e) {
        showToast(e.message, 'error');
    }
}

// ============================================================
// حفظ بيانات الملف الشخصي
// ============================================================
async function saveProfile() {
    if (!currentCustomer) return;

    const updateData = {
        name: document.getElementById('edit-name')?.value,
        phone2: document.getElementById('edit-phone2')?.value,
        notes: document.getElementById('edit-notes')?.value,
    };

    try {
        const data = await api(`/customers/${currentCustomer.id}`, 'PUT', updateData);
        if (data.success && data.customer) {
            currentCustomer = data.customer;

            const index = customersCache.findIndex(c => c.id === currentCustomer.id);
            if (index !== -1) customersCache[index] = currentCustomer;

            renderExistingCustomer();

            const titleEl = document.getElementById('right-panel-title');
            if (titleEl) titleEl.textContent = currentCustomer.name;

            showToast('تم حفظ التعديلات ✓', 'success');
        }
    } catch (e) {
        showToast(e.message, 'error');
    }
}

// ============================================================
// اللوحة اليمنى
// ============================================================
function updateRightPanel(customer) {
    const emptyEl = document.getElementById('right-empty');
    const historyTab = document.getElementById('tab-history');
    const profileTab = document.getElementById('tab-profile');
    const titleEl = document.getElementById('right-panel-title');

    if (!customer) {
        if (emptyEl) emptyEl.style.display = 'flex';
        if (historyTab) historyTab.style.display = 'none';
        if (profileTab) profileTab.style.display = 'none';
        if (titleEl) titleEl.textContent = 'لوحة العميل';
        return;
    }

    if (emptyEl) emptyEl.style.display = 'none';

    if (currentTab === 'history') {
        if (historyTab) historyTab.style.display = 'block';
        if (profileTab) profileTab.style.display = 'none';
        renderHistory();
    } else {
        if (historyTab) historyTab.style.display = 'none';
        if (profileTab) profileTab.style.display = 'block';
        fillProfileTab(customer);
    }

    if (titleEl) titleEl.textContent = customer.name;
}

function fillProfileTab(customer) {
    const nameInput = document.getElementById('edit-name');
    if (nameInput) nameInput.value = customer.name;

    const phone1Input = document.getElementById('edit-phone1');
    if (phone1Input) phone1Input.value = customer.phone;

    const phone2Input = document.getElementById('edit-phone2');
    if (phone2Input) phone2Input.value = customer.phone2 || '';

    const notesInput = document.getElementById('edit-notes');
    if (notesInput) notesInput.value = customer.notes || '';
}

// ============================================================
// سجل الطلبات
// ============================================================
function renderHistory() {
    if (!currentCustomer) return;

    const orders = currentCustomer.orders || [];
    const searchValue = document.getElementById('hist-search')?.value.toLowerCase() || '';

    const filtered = orders.filter(o =>
        !searchValue ||
        o.id?.toLowerCase().includes(searchValue) ||
        o.items?.toLowerCase().includes(searchValue) ||
        o.date?.includes(searchValue)
    );

    const total = orders.length;
    const paid = orders.filter(o => o.status === 'paid' || o.status === 'delivered').length;
    const cancelled = orders.filter(o => o.status === 'cancelled').length;
    const totalValue = orders.filter(o => o.status === 'paid').reduce((s, o) => s + (o.amount || 0), 0);

    const rhTotal = document.getElementById('rh-total');
    if (rhTotal) rhTotal.textContent = total;

    const rhPaid = document.getElementById('rh-paid');
    if (rhPaid) rhPaid.textContent = paid;

    const rhCancelled = document.getElementById('rh-cancelled');
    if (rhCancelled) rhCancelled.textContent = cancelled;

    const rhValue = document.getElementById('rh-value');
    if (rhValue) rhValue.textContent = totalValue.toLocaleString();

    const historyList = document.getElementById('order-history-list');
    if (!historyList) return;

    if (filtered.length === 0) {
        historyList.innerHTML = '<div style="text-align:center;padding:24px;color:var(--muted);font-size:12px;">لا توجد طلبات</div>';
        return;
    }

    historyList.innerHTML = filtered.map(o => `
        <div class="order-row" style="display:flex;align-items:center;justify-content:space-between;padding:10px;border-bottom:1px solid var(--border);">
            <div>
                <div style="font-size:12px;font-weight:600;">${o.id || '#'}</div>
                <div style="font-size:10px;color:var(--muted);">${o.items || '—'}</div>
            </div>
            <div style="font-size:10px;color:var(--muted);">${o.date || '—'}</div>
            <div style="font-size:13px;font-weight:600;color:var(--gold);">${(o.amount || 0).toLocaleString()} ج</div>
            <span class="badge ${getStatusBadgeClass(o.status)}">${getStatusLabel(o.status)}</span>
        </div>
    `).join('');
}

function getStatusLabel(status) {
    const labels = {
        pending: 'معلق',
        preparing: 'يتم التحضير',
        ready: 'جاهز',
        delivered: 'خرج للتوصيل',
        paid: 'مكتمل',
        cancelled: 'ملغي'
    };
    return labels[status] || status;
}

function getStatusBadgeClass(status) {
    const classes = {
        pending: 'badge-orange',
        preparing: 'badge-orange',
        ready: 'badge-blue',
        delivered: 'badge-blue',
        paid: 'badge-green',
        cancelled: 'badge-red'
    };
    return classes[status] || 'badge-muted';
}

// ============================================================
// دوال UI مساعدة
// ============================================================
function showAddNewAddr() {
    const form = document.getElementById('new-addr-form');
    if (form) form.style.display = 'block';
}

function hideAddAddr() {
    const form = document.getElementById('new-addr-form');
    if (form) form.style.display = 'none';
}

function editCustomer() {
    currentTab = 'profile';
    const btns = document.querySelectorAll('.tab-btn');
    if (btns[0]) btns[0].classList.remove('active');
    if (btns[1]) btns[1].classList.add('active');

    const historyTab = document.getElementById('tab-history');
    const profileTab = document.getElementById('tab-profile');
    if (historyTab) historyTab.style.display = 'none';
    if (profileTab) profileTab.style.display = 'block';
}

function viewHistory() {
    currentTab = 'history';
    const btns = document.querySelectorAll('.tab-btn');
    if (btns[0]) btns[0].classList.add('active');
    if (btns[1]) btns[1].classList.remove('active');

    const historyTab = document.getElementById('tab-history');
    const profileTab = document.getElementById('tab-profile');
    if (historyTab) historyTab.style.display = 'block';
    if (profileTab) profileTab.style.display = 'none';

    renderHistory();
}

function switchTabDelvery(tab, btn) {
    currentTab = tab;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const historyTab = document.getElementById('tab-history');
    const profileTab = document.getElementById('tab-profile');

    if (tab === 'history') {
        if (historyTab) historyTab.style.display = 'block';
        if (profileTab) profileTab.style.display = 'none';
        renderHistory();
    } else {
        if (historyTab) historyTab.style.display = 'none';
        if (profileTab) profileTab.style.display = 'block';
    }
}

function deleteCustomer() {
    if (confirm('⚠️ هل تريد حذف هذا العميل؟')) {
        showToast('سيتم حذف العميل قريباً', 'info');
    }
}

// ============================================================
// تأكيد الأوردر
// ============================================================
function placeOrder() {
    if (!currentCustomer) { showToast('ابحث عن عميل أولاً', 'error'); return; }

    const zone = getZoneName('order');
    const addrSelectVal = document.getElementById('order-addr-select')?.value;
    const isNewAddr = addrSelectVal === 'new';
    const newAddrVal = document.getElementById('order-new-addr')?.value.trim();

    if (!zone) { showToast('اختر الزون / المنطقة', 'error'); return; }
    if (!addrSelectVal) { showToast('اختر عنوان التوصيل', 'error'); return; }
    if (isNewAddr && !newAddrVal) { showToast('أدخل العنوان الجديد', 'error'); return; }

    const zoneInfo = zonesCache.find(z => z.name === zone);
    const a = isNewAddr ? null : currentCustomer.addresses.find(x => x.id === parseInt(addrSelectVal));
    const addrText = isNewAddr ? newAddrVal : a?.value;

    const building = document.getElementById('order-building')?.value || '';
    const floor = document.getElementById('order-floor')?.value || '';
    const apt = document.getElementById('order-apt')?.value || '';
    const detail = [
        building && 'عمارة ' + building,
        floor && 'دور ' + floor,
        apt && 'شقة ' + apt
    ].filter(Boolean).join(' — ');
    document.getElementById('module-customers').style.display = 'none';   
    document.getElementById('order-build-screen').style.display = 'block';   
    document.getElementById('ord-phone').value=document.getElementById('phone1').value;
    document.getElementById('ord-fee').value=zoneInfo.price;
    document.getElementById('ord-name').value=document.getElementById('os-name').textContent;
    document.getElementById('ord-address').value=`${zoneInfo?.name}-${detail ? '\n' + detail : ''}`;
    document.getElementById('phone1').value='';


    // loadMenu();
    showToast(`✅ تم بدء الأوردر\nالعميل: ${currentCustomer.name}\nالزون: ${zoneInfo?.name} — ${zoneInfo?.price} ج\nالعنوان: ${addrText}${detail ? '\n' + detail : ''}`, 'success');
}
// ============================================================
// دوال مساعدة عامة
// ============================================================
function escapeHtml(str) {
    if (!str) return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// function showToast(message, type = 'info') {
//     const toast = document.createElement('div');
//     toast.textContent = message;
//     toast.style.cssText = `
//         position: fixed;
//         bottom: 20px;
//         right: 20px;
//         background: ${type === 'error' ? '#e05555' : type === 'success' ? '#4caf7d' : '#212168'};
//         color: white;
//         padding: 10px 20px;
//         border-radius: 8px;
//         z-index: 10000;
//         font-size: 13px;
//         animation: slideIn 0.3s ease;
//         white-space: pre-line;
//         max-width: 300px;
//     `;
//     document.body.appendChild(toast);
//     setTimeout(() => toast.remove(), 3000);
// }

// ============================================================
// CSS
// ============================================================
const style = document.createElement('style');
style.textContent = `
    .customer-list-item {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px;
        border-bottom: 1px solid var(--border);
        cursor: pointer;
        transition: background 0.2s;
    }
    .customer-list-item:hover { background: rgba(212,168,83,0.1); }
    .customer-avatar {
        width: 40px; height: 40px;
        background: var(--gold);
        border-radius: 50%;
        display: flex; align-items: center; justify-content: center;
        font-weight: bold; color: white; flex-shrink: 0;
    }
    .customer-info { flex: 1; }
    .customer-name { font-weight: 600; font-size: 14px; }
    .customer-phone, .customer-phone2 { font-size: 11px; color: var(--text-muted); }
    .customer-stats { display: flex; gap: 8px; }
    .stat-badge {
        background: rgba(212,168,83,0.1);
        padding: 4px 8px; border-radius: 12px;
        font-size: 10px; color: var(--gold);
    }
    .addr-item {
        padding: 10px; margin-bottom: 8px;
        border-radius: 8px; cursor: pointer; transition: all 0.2s;
    }
    .addr-item:hover { background: rgba(212,168,83,0.08); }
    .addr-item.selected {
        background: rgba(212,168,83,0.15);
        border: 1px solid var(--gold);
    }
    .zone-info {
        margin-top: 6px; padding: 6px 10px;
        background: rgba(212,168,83,0.08);
        border-radius: 8px; font-size: 11px;
        align-items: center; gap: 6px;
    }
    .customers-list { max-height: 300px; overflow-y: auto; }

    /* Zone dropdown */
    .zone-wrap { position: relative; width: 100%; }
    .zone-input {
        width: 100%; padding: 8px 12px;
        border-radius: 8px; border: 1px solid var(--border);
        background: var(--bg2); color: var(--text);
        font-size: 13px; box-sizing: border-box; outline: none;
    }
    .zone-input:focus { border-color: var(--gold); }
    .zone-dropdown {
        position: absolute; top: calc(100% + 4px); right: 0; left: 0;
        background: var(--bg2); border: 1px solid var(--border);
        border-radius: 8px; max-height: 200px; overflow-y: auto;
        z-index: 999; display: none;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    }
    .zone-dropdown.open { display: block; }
    .zone-option {
        padding: 9px 12px; cursor: pointer;
        font-size: 13px; color: var(--text);
        display: flex; justify-content: space-between; align-items: center;
        border-bottom: 1px solid var(--border);
    }
    .zone-option:last-child { border-bottom: none; }
    .zone-option:hover, .zone-option.highlighted { background: rgba(212,168,83,0.1); }
    .z-price { font-size: 11px; color: var(--text-muted); }
    .zone-empty { padding: 12px; text-align: center; font-size: 12px; color: var(--text-muted); }
    .zone-info-bar {
        margin-top: 6px; padding: 6px 10px;
        background: rgba(212,168,83,0.08);
        border-radius: 8px; font-size: 11px;
        display: none; gap: 6px; align-items: center; flex-wrap: wrap;
    }
    .zone-info-bar.show { display: flex; }
    .z-dot {
        width: 8px; height: 8px;
        border-radius: 50%; background: #4caf7d; flex-shrink: 0;
    }
`;

document.head.appendChild(style);
