// ===== STATE =====
let currentTableId   = null;
let currentTableNum  = null;
let tablePayMethod   = 'cash';
let tableCheckPrinted = false; // هل الشيك اتطبع قبل كده
let currentTableOrders = [];
let tableDiscount    = 0;

// ===== LOAD TABLES =====
async function loadTables() {
  try {
    const d = await api('/tables');
    const tables   = d.tables;
    const grid     = document.getElementById('tables-grid');
    const subtitle = document.getElementById('tables-subtitle');

    const openCount = tables.filter(t => t.isOpen).length;
    const freeCount = tables.length - openCount;
    subtitle.textContent = `${tables.length} طاولة — ${openCount} مشغولة — ${freeCount} متاحة`;

    if (!tables.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
        <div class="icon">🍽️</div>
        <p>لا توجد طاولات — اضغط إدارة الطاولات لإضافتها</p>
      </div>`;
      return;
    }

    grid.innerHTML = tables.map(t => {
      const isOpen    = t.isOpen;
      const openTime  = t.openedAt ? timeSince(t.openedAt) : '';
      const orderCount = t.currentOrderId ? 1 : 0;

      return `
        <div class="table-card-icon ${isOpen ? 'open' : 'free'}"
          onclick="openTableDetail('${t._id}', ${t.number})">
          ${isOpen ? `<div class="table-orders-count">!</div>` : ''}
          <div style="font-size:36px;">🪑</div>
          <div class="table-icon-num">${t.number}</div>
          ${t.name ? `<div style="font-size:11px;color:var(--text-dim);">${t.name}</div>` : ''}
          <div class="table-icon-status ${isOpen ? 'open' : 'free'}">
            ${isOpen ? 'مشغولة' : 'متاحة'}
          </div>
          ${isOpen && openTime ? `<div class="table-icon-time">${openTime}</div>` : ''}
          <div style="font-size:11px; color:var(--text-dim);">
            ${t.capacity} كرسي
          </div>
        </div>`;
    }).join('');
  } catch (e) {
    showToast('خطأ في تحميل الطاولات', 'error');
  }
}

// ===== OPEN TABLE DETAIL =====
async function openTableDetail(tableId, tableNum) {
  currentTableId  = tableId;
  currentTableNum = tableNum;
  tableDiscount   = 0;
  tableCheckPrinted = false;

  document.getElementById('table-detail-title').textContent = `طاولة ${tableNum}`;
  openModal('modal-table-detail');
  await refreshTableDetail();
}

async function refreshTableDetail() {
  try {
    const d = await api(`/tables/${currentTableId}/orders`);
    const table  = d.table;
    currentTableOrders = d.orders;

    // badge
    const badge = document.getElementById('table-detail-badge');
    badge.textContent = table.isOpen ? 'مشغولة' : 'متاحة';
    badge.className   = `badge ${table.isOpen ? 'badge-cancelled' : 'badge-delivered'}`;

    // info bar
    const infoBar = document.getElementById('table-info-bar');
    infoBar.innerHTML = table.isOpen ? `
      <span>⏱ فتحت منذ: <strong>${timeSince(table.openedAt)}</strong></span>
      <span>🪑 السعة: <strong>${table.capacity} كرسي</strong></span>
      <span>📋 أوردرات: <strong>${currentTableOrders.length}</strong></span>
    ` : `<span style="color:var(--success);">✅ الطاولة متاحة</span>`;

    // أوردرات
    const list = document.getElementById('table-orders-list');

    if (!currentTableOrders.length && !table.isOpen) {
      list.innerHTML = `
        <div style="text-align:center; padding:30px;">
          <div style="font-size:40px; margin-bottom:10px;">🪑</div>
          <p style="color:var(--text-muted); margin-bottom:16px;">الطاولة متاحة</p>
          <button class="btn btn-primary" onclick="startTableOrder()">
            + بدء أوردر جديد
          </button>
        </div>`;
      document.getElementById('table-total-bar').style.display = 'none';
      return;
    }

    if (!currentTableOrders.length && table.isOpen) {
      list.innerHTML = `
        <div style="text-align:center; padding:20px;">
          <p style="color:var(--text-muted); margin-bottom:12px;">لا توجد أوردرات حالية</p>
          <button class="btn btn-primary" onclick="addOrderToTable()">+ إضافة أوردر</button>
        </div>`;
    } else {
      list.innerHTML = currentTableOrders.map(o => renderTableOrder(o)).join('');
    }

    // إجمالي
    const grandTotal = currentTableOrders.reduce((s, o) => s + o.totalAmount, 0) - tableDiscount;
    const totalBar   = document.getElementById('table-total-bar');
    totalBar.style.display = 'flex';
    document.getElementById('table-grand-total').textContent = grandTotal + ' ج';

  } catch (e) {
    showToast('خطأ في تحميل الطاولة', 'error');
  }
}

function renderTableOrder(o) {
  const statusColors = {
    pending:   'var(--warning)',
    confirmed: 'var(--info)',
    preparing: '#a070f0',
    ready:     'var(--success)',
  };
  return `
    <div class="table-order-card">
      <div class="table-order-header">
        <div style="display:flex; align-items:center; gap:8px;">
          <strong style="font-size:14px;">${o.orderNumber}</strong>
          <span style="font-size:11px; padding:2px 8px; border-radius:10px;
            background:rgba(255,255,255,0.06); color:${statusColors[o.status] || 'var(--text-muted)'};">
            ${statusLabel(o.status)}
          </span>
          <span style="font-size:11px; color:var(--text-dim);">
            ${timeSince(o.createdAt)}
          </span>
        </div>
        <div style="display:flex; gap:6px;">
          <button class="btn btn-ghost btn-sm" onclick="sendToKitchen('${o._id}')">
            👨‍🍳 إرسال مطبخ
          </button>
          <button class="btn btn-ghost btn-sm" onclick="openAddToOrder('${o._id}')">
            + إضافة
          </button>
        </div>
      </div>
      <div style="display:flex; flex-direction:column; gap:4px;">
        ${o.items.map(i => `
          <div style="display:flex; justify-content:space-between; font-size:12px; padding:3px 0;
            border-bottom:1px solid rgba(42,42,42,0.4);">
            <span>${i.name} × ${i.quantity}
              ${i.notes ? `<span style="color:var(--text-dim); font-size:11px;"> (${i.notes})</span>` : ''}
            </span>
            <span style="color:var(--gold);">${i.price * i.quantity} ج</span>
          </div>`).join('')}
      </div>
      <div style="display:flex; justify-content:flex-end; margin-top:8px;">
        <strong style="color:var(--gold);">${o.totalAmount} ج</strong>
      </div>
    </div>`;
}

// ===== START TABLE ORDER =====
async function startTableOrder() {
  // افتح الطاولة أولاً
  try {
    await api(`/tables/${currentTableId}/open`, 'POST');
  } catch (e) { /* ممكن تكون مفتوحة */ }
  closeModal('modal-table-detail');
  addOrderToTable();
}

function addOrderToTable() {
  closeModal('modal-table-detail');
  // اذهب لشاشة عمل الأوردر مع تحديد نوع صالة وإخفاء اختيار النوع
  selectTypeAndProceed('dine-in', currentTableNum);
}

// ===== SEND TO KITCHEN =====
async function sendToKitchen(orderId) {
  try {
    await api(`/orders/${orderId}/status`, 'PUT', { status: 'confirmed' });
    showToast('✅ تم الإرسال للمطبخ', 'success');
    refreshTableDetail();
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ===== ADD TO EXISTING ORDER =====
function openAddToOrder(orderId) {
  closeModal('modal-table-detail');
  // افتح شاشة الأوردر مع تحميل الأوردر الموجود
  loadExistingOrder(orderId);
}

async function loadExistingOrder(orderId) {
  try {
    const d = await api(`/orders/${orderId}`);
    const o = d.order;

    // حمّل الأوردر في الشاشة
    orderItems = o.items.map(i => ({
      id:      i.menuItem?._id || i.menuItem,
      name:    i.name,
      price:   i.price,
      qty:     i.quantity,
      extras:  [],
      comment: i.notes || '',
    }));

    existingOrderId = orderId; // هنحتاجه عند الحفظ
    selectTypeAndProceed('dine-in', o.tableNumber, true);
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ===== PRINT TABLE CHECK =====
function printTableCheck(isManagerCopy = false) {
  if (tableCheckPrinted && !isManagerCopy) {
    showToast('الشيك اتطبع من قبل — اطلب من المدير للطباعة مجدداً', 'error');
    return;
  }
  if (!currentUser || (tableCheckPrinted && currentUser.role !== 'admin')) {
    showToast('صلاحية المدير مطلوبة لطباعة نسخة ثانية', 'error');
    return;
  }

  const grandTotal = currentTableOrders.reduce((s, o) => s + o.totalAmount, 0) - tableDiscount;
  const win = window.open('', '_blank', 'width=380,height=650');

  win.document.write(`
    <html dir="rtl"><head>
    <meta charset="UTF-8"/>
    <style>
      * { margin:0; padding:0; box-sizing:border-box; }
      body { font-family:'Courier New',monospace; font-size:13px; padding:16px; direction:rtl; }
      h2   { text-align:center; font-size:15px; margin-bottom:2px; }
      .sub { text-align:center; color:#888; font-size:11px; margin-bottom:10px; }
      hr   { border:none; border-top:1px dashed #ccc; margin:8px 0; }
      .row { display:flex; justify-content:space-between; padding:2px 0; }
      .total { font-size:16px; font-weight:bold; }
      .copy  { text-align:center; background:#000; color:#fff; padding:3px 10px;
               font-size:11px; border-radius:4px; display:inline-block; margin-bottom:8px; }
    </style>
    </head><body>
    ${isManagerCopy ? '<div style="text-align:center;margin-bottom:8px;"><span class="copy">نسخة مدير</span></div>' : ''}
    <h2>🍽️ خدمة مطعمك</h2>
    <div class="sub">${new Date().toLocaleString('ar-EG')}</div>
    <hr/>
    <div class="row"><span>طاولة</span><strong>${currentTableNum}</strong></div>
    <hr/>
    ${currentTableOrders.map(o => `
      <div style="margin-bottom:6px;">
        <div style="font-size:11px;color:#888;margin-bottom:3px;">${o.orderNumber}</div>
        ${o.items.map(i => `
          <div class="row">
            <span>${i.name} × ${i.quantity}</span>
            <span>${i.price * i.quantity} ج</span>
          </div>`).join('')}
      </div>`).join('<hr style="border-style:dotted;"/>')}
    <hr/>
    ${tableDiscount ? `
      <div class="row"><span>خصم</span><span>- ${tableDiscount} ج</span></div>` : ''}
    <div class="row total"><span>الإجمالي</span><span>${grandTotal} ج</span></div>
    <hr/>
    <div style="text-align:center;font-size:11px;color:#aaa;margin-top:10px;">شكراً لزيارتكم ❤️</div>
    </body></html>`);

  win.document.close();
  win.print();

  if (!isManagerCopy) tableCheckPrinted = true;

  // أخفِ زر الطباعة وأظهر رسالة
  if (!isManagerCopy) {
    const btn = document.getElementById('btn-print-check');
    if (btn) {
      btn.textContent = '🖨️ طُبع (نسخة ثانية من المدير)';
      btn.onclick = () => {
        if (currentUser?.role === 'admin') printTableCheck(true);
        else showToast('صلاحية المدير فقط', 'error');
      };
    }
  }
}

// ===== TABLE DISCOUNT =====
async function applyTableDiscount() {
  if (currentUser?.role !== 'admin') {
    showToast('صلاحية المدير فقط', 'error');
    return;
  }
  openModal('modal-discount');
  document.getElementById('discount-confirm').onclick = async () => {
    const type  = document.getElementById('discount-type').value;
    const value = parseFloat(document.getElementById('discount-value').value) || 0;
    const grandTotal = currentTableOrders.reduce((s, o) => s + o.totalAmount, 0);

    if (type === 'percent') tableDiscount = (grandTotal * value) / 100;
    if (type === 'fixed')   tableDiscount = value;
    tableDiscount = Math.min(tableDiscount, grandTotal);

    closeModal('modal-discount');
    showToast(`✅ تم تطبيق خصم ${tableDiscount.toFixed(0)} ج`, 'success');
    refreshTableDetail();
  };
}

// ===== TABLE PAYMENT =====
function openTablePayment() {
  const grandTotal = currentTableOrders.reduce((s, o) => s + o.totalAmount, 0) - tableDiscount;
  document.getElementById('table-pay-total').textContent = grandTotal + ' ج';
  document.getElementById('tpay-paid').value  = '';
  document.getElementById('tpay-change').textContent = '0 ج';
  tablePayMethod = 'cash';
  selectTablePayMethod('cash');
  openModal('modal-table-payment');
}

function selectTablePayMethod(method) {
  tablePayMethod = method;
  ['cash','card','online'].forEach(m => {
    document.getElementById('tpay-' + m)?.classList.toggle('active', m === method);
  });
  document.getElementById('tpay-cash-wrap').style.display = method === 'cash' ? 'flex' : 'none';
  if (method === 'cash') document.getElementById('tpay-cash-wrap').style.flexDirection = 'column';
}

function calcTableChange() {
  const total  = currentTableOrders.reduce((s, o) => s + o.totalAmount, 0) - tableDiscount;
  const paid   = parseFloat(document.getElementById('tpay-paid').value) || 0;
  const change = paid - total;
  const el     = document.getElementById('tpay-change');
  el.textContent = Math.max(0, change) + ' ج';
  el.style.color = change >= 0 ? 'var(--success)' : 'var(--danger)';
}

async function confirmTablePayment() {
  try {
    // ادفع كل أوردرات الطاولة
    for (const o of currentTableOrders) {
      await api(`/orders/${o._id}/pay`, 'POST', { paymentMethod: tablePayMethod });
      if (currentShift)
        await api(`/orders/${o._id}`, 'PUT', { shiftId: currentShift._id });
    }

    // أغلق الطاولة
    await api(`/tables/${currentTableId}/close`, 'POST');

    closeModal('modal-table-payment');
    closeModal('modal-table-detail');
    showToast('✅ تم الدفع وإغلاق الطاولة', 'success');
    loadTables();
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ===== MANAGE TABLES (admin) =====
function openAddTablesModal() {
  openModal('modal-manage-tables');
  loadManageTablesList();
}

async function loadManageTablesList() {
  try {
    const d    = await api('/tables');
    const list = document.getElementById('manage-tables-list');
    list.innerHTML = d.tables.map(t => `
      <div style="display:flex; align-items:center; justify-content:space-between;
        padding:8px 12px; background:var(--surface2); border-radius:var(--radius-sm);
        border:1px solid var(--border);">
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="font-weight:600;">طاولة ${t.number}</span>
          ${t.name ? `<span style="font-size:12px;color:var(--text-muted);">${t.name}</span>` : ''}
          <span style="font-size:11px;color:var(--text-dim);">${t.capacity} كرسي</span>
        </div>
        <div style="display:flex; gap:6px;">
          <span class="badge ${t.isOpen ? 'badge-cancelled' : 'badge-delivered'}">
            ${t.isOpen ? 'مشغولة' : 'متاحة'}
          </span>
          <button class="btn btn-danger btn-sm" onclick="deleteTable('${t._id}')">حذف</button>
        </div>
      </div>`).join('');
  } catch (e) { }
}

async function addTablesBulk() {
  const count    = parseInt(document.getElementById('add-tables-count').value) || 0;
  const capacity = parseInt(document.getElementById('add-tables-capacity').value) || 4;
  if (!count) { showToast('ادخل عدد الطاولات', 'error'); return; }
  try {
    const d = await api('/tables/bulk', 'POST', { count, capacity });
    showToast(`✅ تم إضافة ${d.count} طاولة`, 'success');
    loadManageTablesList();
    loadTables();
  } catch (e) {
    showToast(e.message, 'error');
  }
}

async function deleteTable(id) {
  if (!confirm('حذف الطاولة؟')) return;
  try {
    await api(`/tables/${id}`, 'DELETE');
    showToast('تم الحذف', 'success');
    loadManageTablesList();
    loadTables();
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ===== HELPERS =====
function timeSince(date) {
  const diff = Math.floor((Date.now() - new Date(date)) / 1000);
  if (diff < 60)   return `${diff} ث`;
  if (diff < 3600) return `${Math.floor(diff / 60)} د`;
  return `${Math.floor(diff / 3600)} س ${Math.floor((diff % 3600) / 60)} د`;
}

// ---------------------------------------------------------
async function loadOrdersTable() {
  const status = document.getElementById('filter-status')?.value || '';
  const type   = document.getElementById('filter-type')?.value   || '';
  let q = '?';
  if (status) q += 'status=' + status + '&';
  if (type)   q += 'type='   + type   + '&';

  try {
    const d = await api('/orders' + q);
    const tbody = document.getElementById('orders-body');

    if (!d.orders.length) {
      tbody.innerHTML = `<tr><td colspan="10" class="empty-state">
        <div class="icon">📋</div><p>لا توجد طلبات</p>
      </td></tr>`;
      return;
    }

    tbody.innerHTML = d.orders.map(o => {
      const times = buildTimingBadges(o);
      return `
        <tr>
          <td>
            <input type="checkbox"
              style="accent-color:var(--gold); width:15px; height:15px; cursor:pointer;"
              onchange="toggleOrderSelect('${o._id}', this)"
              ${selectedOrders.has(o._id) ? 'checked' : ''}/>
          </td>
          <td><strong>${o.orderNumber}</strong></td>
          <td>${o.customer.name}</td>
          <td style="color:var(--text-muted); font-size:12px;" dir="ltr">${o.customer.phone}</td>
          <td><span class="badge badge-${o.type}">${typeLabel(o.type)}</span></td>
          <td>
            <strong>${o.totalAmount} ج</strong>
            ${o.discount?.amount ? `<div style="font-size:11px;color:var(--success);">خصم ${o.discount.amount} ج</div>` : ''}
            ${o.isGift ? `<div style="font-size:11px;color:var(--gold);">ضيافة</div>` : ''}
          </td>
          <td><span class="badge badge-${o.status}">${statusLabel(o.status)}</span></td>
          <td>
            <div style="display:flex; flex-direction:column; gap:3px; font-size:11px;">
              ${times}
            </div>
          </td>
          <td style="color:var(--text-muted); font-size:12px;">
            ${new Date(o.createdAt).toLocaleDateString('ar-EG')}
          </td>
          <td>
            <div class="status-actions">
              ${nextStatuses(o.status).map(s =>
                `<button class="status-btn" onclick="updateStatus('${o._id}','${s}')">
                  ${statusLabel(s)}
                </button>`
              ).join('')}
              ${currentUser?.role === 'admin' && !o.isGift ? `
                <button class="status-btn" style="color:var(--gold);"
                  onclick="applyDiscount('${o._id}')">خصم</button>
                <button class="status-btn" style="color:var(--text-muted);"
                  onclick="markAsGift('${o._id}')">ضيافة</button>` : ''}
            </div>
          </td>
        </tr>`;
    }).join('');
  } catch (e) {
    showToast('خطأ في تحميل الطلبات: ' + e.message, 'error');
  }
}

function buildTimingBadges(o) {
  const t = o.timings || {};
  const parts = [];

  if (t.orderedAt || o.createdAt) {
    parts.push(`<span style="color:var(--text-dim);">
      🕐 طلب: ${formatTime(t.orderedAt || o.createdAt)}
    </span>`);
  }
  if (t.prepStartAt) {
    parts.push(`<span style="color:var(--warning);">
      👨‍🍳 بدأ: ${formatTime(t.prepStartAt)}
    </span>`);
  }
  if (t.readyAt) {
    parts.push(`<span style="color:var(--success);">
      ✅ جاهز: ${formatTime(t.readyAt)}
    </span>`);
  }
  if (t.deliveredAt) {
    parts.push(`<span style="color:var(--info);">
      🚗 سُلّم: ${formatTime(t.deliveredAt)}
    </span>`);
  }

  // حساب المدة الكلية
  if ((t.orderedAt || o.createdAt) && t.deliveredAt) {
    const diffMin = Math.round(
      (new Date(t.deliveredAt) - new Date(t.orderedAt || o.createdAt)) / 60000
    );
    parts.push(`<span style="color:var(--gold); font-weight:500;">
      ⏱ ${diffMin} دقيقة
    </span>`);
  }

  return parts.join('') || `<span style="color:var(--text-dim);">—</span>`;
}

function formatTime(date) {
  return new Date(date).toLocaleTimeString('ar-EG', {
    hour:   '2-digit',
    minute: '2-digit',
  });
}