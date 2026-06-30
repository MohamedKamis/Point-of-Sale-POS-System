// ===== STATE =====
// let currentDrawer = null;

// ===== CHECK DRAWER ON LOAD =====
async function checkCurrentDrawer() {
  try {
    const d = await api('/drawers/mine');
    currentDrawer = d.drawer;
    updateDrawerUI();
  } catch (e) {
    currentDrawer = null;
  }
}

function updateDrawerUI() {
  const el = document.getElementById('drawer-indicator');
  if (!el) return;

  if (currentDrawer) {
    const since = timeSince(currentDrawer.openedAt);
    el.innerHTML = `
      <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
        <span style="font-size:12px; color:var(--success);">
          🗄️ دراورك مفتوح منذ ${since}
        </span>
        <button class="btn btn-ghost btn-sm" onclick="closeDrawerBreak()">
          ☕ بريك / إغلاق الدراور
        </button>
      </div>`;
  } else {
    el.innerHTML = `
      <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
        <span style="font-size:12px; color:var(--danger);">🗄️ دراورك مغلق</span>
        <button class="btn btn-primary btn-sm" onclick="openDrawerSession()">
          فتح الدراور
        </button>
      </div>`;
  }
}

// ===== OPEN DRAWER =====
async function openDrawerSession() {
  const cash = prompt('رصيد فتح الدراور (جنيه):', '0');
  if (cash === null) return;
  try {
    const d = await api('/drawers/open', 'POST', { openCash: parseFloat(cash) || 0 });
    currentDrawer = d.drawer;
    updateDrawerUI();
    showToast('✅ تم فتح الدراور', 'success');
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ===== CLOSE DRAWER (بريك) =====
async function closeDrawerBreak() {
  if (!confirm('هتقفل الدراور وتاخد بريك؟')) return;
  try {
    const d = await api('/drawers/close', 'POST');
    currentDrawer = null;
    updateDrawerUI();
    showToast('✅ تم إغلاق الدراور', 'success');
    printDrawerReport(d.drawer);
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ===== PRINT DRAWER REPORT =====
function printDrawerReport(drawer) {
  const s   = drawer.summary;
  const win = window.open('', '_blank', 'width=380,height=580');
  win.document.write(`
    <html dir="rtl"><head>
    <meta charset="UTF-8"/>
    <style>
      * { margin:0; padding:0; box-sizing:border-box; }
      body { font-family:'Courier New',monospace; font-size:13px; padding:16px; direction:rtl; }
      h2   { text-align:center; font-size:15px; margin-bottom:2px; }
      .sub { text-align:center; color:#888; font-size:11px; margin-bottom:10px; }
      hr   { border:none; border-top:1px dashed #ccc; margin:8px 0; }
      .row { display:flex; justify-content:space-between; padding:3px 0; }
      .total { font-size:16px; font-weight:bold; }
      .orders { font-size:11px; color:#666; margin-top:4px; line-height:1.6; }
    </style>
    </head><body>
    <h2>🗄️ تقرير الدراور</h2>
    <div class="sub">خدمة مطعمك</div>
    <hr/>
    <div class="row"><span>الموظف</span><strong>${drawer.staffId?.name || ''}</strong></div>
    <div class="row"><span>فتح</span><span>${new Date(drawer.openedAt).toLocaleString('ar-EG')}</span></div>
    <div class="row"><span>إغلاق</span><span>${new Date(drawer.closedAt).toLocaleString('ar-EG')}</span></div>
    <div class="row"><span>رصيد الفتح</span><span>${drawer.openCash} ج</span></div>
    <hr/>
    <div class="row"><span>إجمالي الأوردرات</span><strong>${s.totalOrders}</strong></div>
    <hr/>
    <div class="row"><span>💵 كاش</span><span>${s.totalCash} ج</span></div>
    <div class="row"><span>💳 كارت</span><span>${s.totalCard} ج</span></div>
    <div class="row"><span>📱 أونلاين</span><span>${s.totalOnline} ج</span></div>
    <hr/>
    <div class="row total">
      <span>إجمالي الكاش في الدراور</span>
      <span>${drawer.openCash + s.totalCash} ج</span>
    </div>
    <hr/>
    ${s.orderNumbers.length ? `
      <div style="font-size:11px;color:#888;margin-bottom:4px;">أرقام الأوردرات:</div>
      <div class="orders">${s.orderNumbers.join(' — ')}</div>` : ''}
    <hr/>
    <div style="text-align:center;font-size:11px;color:#aaa;margin-top:8px;">
      يرجى تسليم الدراور للمشرف ❤️
    </div>
    </body></html>`);
  win.document.close();
  win.print();
}

// ===== CHECK DRAWER BEFORE PAY =====
// استدعيها قبل أي عملية دفع كاش
function assertDrawerOpen() {
  if (!currentDrawer) {
    showToast('⚠️ افتح الدراور الخاص بك أولاً', 'error');
    return false;
  }
  return true;
}

// -----------------------------------------------------------
// في confirmPayment
async function confirmPayment() {
  // لو كاش — لازم الدراور مفتوح
  if (payMethod === 'cash' && !assertDrawerOpen()) return;

  try {
    await payOrder(lastSavedOrder._id, payMethod);
    closeModal('modal-payment');
    showToast('✅ تم الدفع', 'success');
    showOrderTypeScreen();
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// في confirmTablePayment
async function confirmTablePayment() {
  if (tablePayMethod === 'cash' && !assertDrawerOpen()) return;

  try {
    for (const o of currentTableOrders) {
      await api(`/orders/${o._id}/pay`, 'POST', { paymentMethod: tablePayMethod });
      if (currentShift)
        await api(`/orders/${o._id}`, 'PUT', { shiftId: currentShift._id });
    }
    await api(`/tables/${currentTableId}/close`, 'POST');
    closeModal('modal-table-payment');
    closeModal('modal-table-detail');
    showToast('✅ تم الدفع وإغلاق الطاولة', 'success');
    loadTables();
  } catch (e) {
    showToast(e.message, 'error');
  }
}