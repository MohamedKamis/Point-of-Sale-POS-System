// ===== pickupOrders.js (النسخة النهائية المصححة) =====

// متغيرات خاصة بالتيك أواي فقط
let pickupOrdersData = [];
let pickupSelectedOrders = new Set();
let pickupSortKey = 'createdat';
let pickupSortDir = 'desc';
let pickupCurrentFocusedRow = null;  // ✅ اسم مختلف
let pickupCurrentDetailsOrder = null; // ✅ اسم مختلف

// ─── فتح الشاشة ─────────────────────────────────────────
async function openPickupOrders() {
  openModal('modal-pickup-orders');
  await loadPickupOrders();
  setupPickupKeyboardNavigation();
}

// ─── تحميل الأوردرات ────────────────────────────────────
async function loadPickupOrders() {
  try {
    document.getElementById('po-tbody').innerHTML = 
      `<tr><td colspan="12" class="empty-state"><p>جاري التحميل...</p></td></tr>`;

    const { orders } = await api('/orders?type=pickup');
    pickupOrdersData = orders || [];
    
    renderPickupTable();
    updatePickupStats();
    
    setTimeout(() => {
      const firstRow = document.querySelector('#po-tbody tr.po-row');
      if (firstRow) {
        pickupMoveFocus(0, document.querySelectorAll('#po-tbody tr.po-row'));
      }
    }, 100);

  } catch (e) {
    showToast('فشل تحميل الأوردرات: ' + e.message, 'error');
  }
}

// ─── Keyboard Navigation ─────────────────────────────────
function setupPickupKeyboardNavigation() {
  const modal = document.getElementById('modal-pickup-orders');
  if (!modal) return;
  
  modal.addEventListener('keydown', pickupHandleKeyboard);
  
  modal.addEventListener('click', function(e) {
    if (e.target.classList.contains('modal-overlay') || e.target.classList.contains('modal-close')) {
      pickupClearKeyboardFocus();
      pickupSelectedOrders.clear();
      poUpdateBulkBar();
    }
  });
}

function pickupHandleKeyboard(e) {
  const rows = document.querySelectorAll('#po-tbody tr.po-row');
  if (!rows.length) return;

  const currentIndex = pickupCurrentFocusedRow ? 
    Array.from(rows).indexOf(pickupCurrentFocusedRow) : 0;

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
      if (pickupCurrentFocusedRow) {
        const checkbox = pickupCurrentFocusedRow.querySelector('.po-cb');
        if (checkbox) {
          checkbox.checked = !checkbox.checked;
          checkbox.onchange();
        }
      }
      return;
      
    case 'Escape':
      e.preventDefault();
      pickupClearKeyboardFocus();
      return;
      
    default:
      return;
  }

  pickupMoveFocus(newIndex, rows);
}

function pickupMoveFocus(index, rows) {
  pickupClearKeyboardFocus();
  pickupCurrentFocusedRow = rows[index];
  
  pickupCurrentFocusedRow.classList.add('po-row-focus');
  pickupCurrentFocusedRow.focus();
  
  pickupCurrentFocusedRow.scrollIntoView({ 
    behavior: 'smooth', 
    block: 'center' 
  });

  pickupUpdateCurrentOrderInfo(parseInt(pickupCurrentFocusedRow.dataset.orderId));
}

function pickupUpdateCurrentOrderInfo(orderId) {
  const order = pickupOrdersData.find(o => o.id === orderId);
  const currentInfo = document.getElementById('po-current-info');
  const currentBar = document.getElementById('po-current-order');
  
  if (currentInfo && currentBar && order) {
    currentInfo.innerHTML = `
      <strong>#${order.ordernumber || orderId}</strong> 
      | <span style="color:var(--text-muted);">${(order.customer||{}).name || '—'}</span>
    `;
    currentBar.style.display = 'inline-flex';
  }
}

function pickupClearKeyboardFocus() {
  if (pickupCurrentFocusedRow) {
    pickupCurrentFocusedRow.classList.remove('po-row-focus');
    pickupCurrentFocusedRow = null;
  }
  const currentBar = document.getElementById('po-current-order');
  if (currentBar) currentBar.style.display = 'none';
}

// ─── باقي الدوال (Stats + Render + Actions) ──────────────
function updatePickupStats() {
  const d = pickupOrdersData;
  const kitchenEl = document.getElementById('po-cnt-kitchen');
  const readyEl = document.getElementById('po-cnt-ready');
  const printedEl = document.getElementById('po-cnt-printed');
  const paidEl = document.getElementById('po-cnt-paid');
  const pendingEl = document.getElementById('po-cnt-pending');
  const totalEl = document.getElementById('po-total-amount');
  
  if (kitchenEl) kitchenEl.textContent  = d.filter(o => o.status === 'preparing').length;
  if (readyEl) readyEl.textContent     = d.filter(o => o.status === 'ready').length;
  if (printedEl) printedEl.textContent = d.filter(o => o.status === 'delivered' && !o.ispaid).length;
  if (paidEl) paidEl.textContent       = d.filter(o => o.ispaid).length;
  if (pendingEl) pendingEl.textContent = d.filter(o => o.status === 'pending').length;
  if (totalEl) totalEl.textContent = 
    d.filter(o => !o.ispaid).reduce((s, o) => s + parseFloat(o.totalamount || 0), 0).toFixed(0) + ' ج';
}

function renderPickupTable() {
  // نفس الكود السابق مع التأكد من وجود العناصر
  const search = (document.getElementById('po-search')?.value || '').toLowerCase();
  const statusF = document.getElementById('po-filter-status')?.value || '';
  const sortDirSel = document.getElementById('po-sort-dir')?.value || pickupSortDir;

  let data = pickupOrdersData.filter(o => {
    const c = o.customer || {};
    if (statusF && o.status !== statusF && !(statusF === 'paid' && o.ispaid)) return false;
    if (search) {
      const hay = `${c.name||''} ${c.phone||''} ${o.ordernumber||''}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  data.sort((a, b) => {
    let va, vb;
    if (pickupSortKey === 'seq')     { va = a.id; vb = b.id; }
    else if (pickupSortKey === 'inv') { va = a.ordernumber; vb = b.ordernumber; }
    else                              { va = a.createdat; vb = b.createdat; }
    const dir = sortDirSel === 'asc' ? 1 : -1;
    return va > vb ? dir : -dir;
  });

  const tbody = document.getElementById('po-tbody');
  const countEl = document.getElementById('po-shown-count');
  
  if (!data.length) {
    if (tbody) tbody.innerHTML = `<tr><td colspan="12" class="empty-state"><p>لا توجد أوردرات</p></td></tr>`;
    if (countEl) countEl.textContent = '0';
    pickupClearKeyboardFocus();
    return;
  }

  if (countEl) countEl.textContent = data.length;

  const STATUS_LABEL = { pending:'معلق', confirmed:'مؤكد', preparing:'مطبخ', ready:'جاهز', delivered:'تم الاستلام', cancelled:'ملغي' };
  const STATUS_CLASS = { pending:'badge-pending', confirmed:'badge-confirmed', preparing:'badge-preparing', ready:'badge-ready', delivered:'badge-delivered', cancelled:'badge-cancelled' };

  if (tbody) {
    tbody.innerHTML = data.map(o => {
      const c = o.customer || {};
      const timings = o.timings || {};
      const recvTime = timings.orderedat ? new Date(timings.orderedat).toLocaleTimeString('ar', {hour:'2-digit', minute:'2-digit'}) : '—';
      const payTime = o.paidat ? new Date(o.paidat).toLocaleTimeString('ar', {hour:'2-digit', minute:'2-digit'}) : '—';
      const statusLabel = o.ispaid ? 'مدفوع' : (STATUS_LABEL[o.status] || o.status);
      const statusClass = o.ispaid ? 'badge-delivered' : (STATUS_CLASS[o.status] || '');

      return `
        <tr class="po-row ${pickupSelectedOrders.has(o.id) ? 'po-selected' : ''}" 
            tabindex="0" data-order-id="${o.id}">
          <td><input type="checkbox" class="po-cb" data-id="${o.id}"
            ${pickupSelectedOrders.has(o.id) ? 'checked' : ''}
            onchange="poToggleRow(this)" style="width:14px;height:14px;accent-color:var(--gold);cursor:pointer;"/></td>
          <td style="color:var(--text-muted);font-size:12px">#${o.id}</td>
          <td style="color:var(--gold);font-weight:600;font-size:12px">${o.ordernumber || '—'}</td>
          <td style="color:var(--text-muted);font-size:12px">${o.casherid || '—'}</td>
          <td><strong style="font-size:13px">${c.name || '—'}</strong></td>
          <td dir="ltr" style="color:var(--text-muted);font-size:12px">${c.phone || '—'}</td>
          <td style="color:var(--gold);font-weight:600">${parseFloat(o.totalamount || 0).toFixed(0)} ج</td>
          <td><span class="badge badge-pickup" style="font-size:11px">${o.paymentmethod || 'كاش'}</span></td>
          <td style="color:var(--text-muted);font-size:12px">${recvTime}</td>
          <td style="color:var(--text-muted);font-size:12px">${payTime}</td>
          <td><span class="badge ${statusClass}" style="font-size:11px">${statusLabel}</span></td>
          <td>
  <button class="po-status-btn po-open-btn ${statusClass}" 
          data-order-id="${o.id}"
          onclick="poOpenOrder(${o.id})"
          style="
            width: 65px; height: 28px; 
            border: none; border-radius: 6px;
            font-size: 12px; font-weight: 600;
            background: linear-gradient(135deg, #16a34a 0%, #15803d 100%);
            color: white; cursor: pointer;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            transition: all 0.2s ease;
            font-family: inherit;
          "
          onmouseover="this.style.transform='translateY(-1px)'; this.style.boxShadow='0 4px 8px rgba(0,0,0,0.15)'"
          onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 4px rgba(0,0,0,0.1)'">
    فتح الطلب
  </button>
</td>
        </tr>`;
    }).join('');

    // Event listeners
    document.querySelectorAll('.po-row').forEach(row => {
      row.addEventListener('focus', () => {
        pickupClearKeyboardFocus();
        pickupCurrentFocusedRow = row;
        row.classList.add('po-row-focus');
        pickupUpdateCurrentOrderInfo(parseInt(row.dataset.orderId));
      });
      
      row.addEventListener('dblclick', () => {
        poQuickAction('details');
      });
    });
  }
}
async function poOpenOrder(params) {
  console.log(params);
  
} 
// باقي الدوال الأساسية
function poToggleAll(cb) {
  document.querySelectorAll('.po-cb').forEach(el => {
    el.checked = cb.checked;
    const id = parseInt(el.dataset.id);
    cb.checked ? pickupSelectedOrders.add(id) : pickupSelectedOrders.delete(id);
  });
  poUpdateBulkBar();
}

function poToggleRow(cb) {
  const id = parseInt(cb.dataset.id);
  cb.checked ? pickupSelectedOrders.add(id) : pickupSelectedOrders.delete(id);
  poUpdateBulkBar();
}

function poUpdateBulkBar() {
  const bar = document.getElementById('po-bulk-bar');
  const countEl = document.getElementById('po-bulk-count');
  if (!bar || !countEl) return;
  
  if (pickupSelectedOrders.size > 0) {
    bar.style.display = 'flex';
    countEl.textContent = pickupSelectedOrders.size;
  } else {
    bar.style.display = 'none';
  }
}

function poSetSort(key, btn) {
  pickupSortKey = key;
  document.querySelectorAll('.po-sort-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderPickupTable();
}

function poFilterStatus(s) {
  const sel = document.getElementById('po-filter-status');
  if (sel) sel.value = s;
  renderPickupTable();
}

async function poQuickAction(action) {
  if (!pickupCurrentFocusedRow && pickupSelectedOrders.size === 0) {
    showToast('يرجى تحديد أوردر أولاً (↑↓ + Enter)', 'warning');
    return;
  }

  let orderId = pickupCurrentFocusedRow ? 
    parseInt(pickupCurrentFocusedRow.dataset.orderId) : 
    [...pickupSelectedOrders][0];

  const o = pickupOrdersData.find(x => x.id === orderId);
  if (!o) return;

  try {
    switch(action) {
      case 'details':
        showToast(`تفاصيل أوردر #${o.ordernumber}`, 'info');
        break;
      case 'pay':
        if (!o.ispaid) {
          await api(`/orders/${orderId}/pay`, 'POST', { paymentMethod: 'cash' });
          showToast(`✅ تم دفع أوردر #${o.ordernumber}`, 'success');
        }
        break;
      case 'print':
        await api(`/orders/${orderId}/status`, 'PUT', { status: 'delivered' });
        showToast(`🖨️ جاري طباعة أوردر #${o.ordernumber}`, 'success');
        break;
      case 'cancel':
        if (confirm(`إلغاء أوردر #${o.ordernumber}؟`)) {
          await api(`/orders/${orderId}/status`, 'PUT', { status: 'cancelled' });
          showToast('تم الإلغاء', 'success');
        }
        break;
      case 'edit':
        closeModal('modal-pickup-orders');
        showToast(`تعديل أوردر #${o.ordernumber}`, 'success');
        break;
    }
    await loadPickupOrders();
  } catch (e) { 
    showToast(e.message, 'error'); 
  }
}

async function poBulkStatus(status) {
  if (!pickupSelectedOrders.size) return;
  try {
    await api('/orders/bulk-status', 'PUT', { ids: [...pickupSelectedOrders], status });
    showToast(`تم تحديث ${pickupSelectedOrders.size} أوردر`, 'success');
    pickupSelectedOrders.clear();
    poUpdateBulkBar();
    await loadPickupOrders();
  } catch (e) { showToast(e.message, 'error'); }
}

// CSS
const poStyle = document.createElement('style');
poStyle.textContent = `
  .po-sort-btn { padding:5px 10px; border-radius:6px; border:1px solid var(--border); background:transparent; color:var(--text-muted); font-size:11px; font-family:inherit; cursor:pointer; transition:all .15s; }
  .po-sort-btn.active { background:var(--gold-dim); border-color:var(--gold); color:var(--gold); }
  #po-tbody tr.po-selected td { background:rgba(201,168,76,0.05); }
  #po-tbody tr.po-row-focus td { background:rgba(59,130,246,0.1) !important; }
  #po-tbody td { padding:10px 8px; border-bottom:1px solid rgba(42,42,42,0.5); vertical-align:middle; }
`;
if (document.head) document.head.appendChild(poStyle);