// ===== STATE =====
let currentShift = null;

// ===== CHECK SHIFT ON LOAD =====
async function checkCurrentShift() {
  try {
    const deviceToken = localStorage.getItem('km_device_token');
    
    // ✅ إرسال الـ token في الـ headers
    const d = await api('/shifts/current','POST',{
      deviceToken:deviceToken,
    });
    
    currentShift = d.shift;
    console.log('Current shift:', d);
    updateShiftUI();
  } catch (e) {
    console.log('Check shift error:', e);
    currentShift = null;
    updateShiftUI();
  }
}

// ===== UPDATE UI =====
function updateShiftUI() {
  const card = document.getElementById('current-shift-card');
  const btnOpen = document.getElementById('btn-open-shift');
  const btnClose = document.getElementById('btn-close-shift');

  if (!card || !btnOpen || !btnClose) return;

  if (currentShift) {
    card.style.display = 'block';
    
    document.getElementById('shift-opened-since').textContent = 
      `منذ ${new Date(currentShift.openedAt).toLocaleTimeString('ar-EG', {
        hour: '2-digit', minute: '2-digit'
      })}`;
    
    document.getElementById('shift-cashier').textContent = currentShift.openedByName || '—';
    document.getElementById('shift-open-cash').textContent = `${formatCurrency(currentShift.openCash)}`;
    document.getElementById('shift-revenue').textContent = `${formatCurrency(currentShift.summary?.totalRevenue || 0)}`;
    document.getElementById('shift-orders-count').textContent = currentShift.summary?.totalOrders || 0;
    document.getElementById('shift-cash').textContent = `${formatCurrency(currentShift.summary?.cashRevenue || 0)}`;
    document.getElementById('shift-card').textContent = `${formatCurrency(currentShift.summary?.cardRevenue || 0)}`;
    document.getElementById('shift-online').textContent = `${formatCurrency(currentShift.summary?.onlineRevenue || 0)}`;

    btnOpen.style.display = 'none';
    btnClose.style.display = 'inline-flex';
  } else {
    card.style.display = 'none';
    btnOpen.style.display = 'inline-flex';
    btnClose.style.display = 'none';
  }
}

// ===== UTILITY FUNCTIONS =====
function formatCurrency(amount) {
  return new Intl.NumberFormat('ar-EG', {
    style: 'currency',
    currency: 'EGP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(amount).replace('ج.م.', 'ج');
}

// ===== OPEN SHIFT =====
function init() {
  openModal('modal-open-shift');
  updateOpenShiftPreview();
}

function updateOpenShiftPreview() {
  const cash = document.getElementById('shift-open-cash-input').value || 0;
  document.getElementById('open-shift-cashier').textContent = currentUser?.name || '—';
  document.getElementById('open-shift-time').textContent = 
    new Date().toLocaleString('ar-EG', { 
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
}

function getDeviceKey() {
  const deviceKey = localStorage.getItem('km_device_token');
  
  if (!deviceKey) {
    showToast('⚠️ مفيش device key', 'error');
    return null;
  }
  
  return deviceKey;
}

async function confirmOpenShift() {
  const cashInput = document.getElementById('shift-open-cash-input');
  const cash = parseFloat(cashInput.value) || 0;
  const deviceKey=getDeviceKey();
  
  if (cash < 0 || !deviceKey) {
    showToast('رصيد البداية لا يمكن أن يكون سالب و لازم يكون في درج', 'error');
    cashInput.focus();
    return;
  }
  // const userToken=localStorage.getItem(km_token)
  try {
    const d = await api('/shifts', 'POST', { 
      openCash: cash,
      permissions: "startWorkCash",
      deviceToken:deviceKey,
      userid:'1',
    });
    currentShift = d.shift;
    closeModal('modal-open-shift');
    updateShiftUI();
    loadShifts(); // تحديث الجدول
    showToast('✅ تم فتح الوردية بنجاح', 'success');
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ===== CLOSE SHIFT =====
async function closeShift(shiftId = null) {
  
  if (!currentShift && !shiftId) {
    showToast('لا توجد وردية مفتوحة', 'error');

    return;
  }
  
  const targetShift = shiftId ? await getShiftById(shiftId) : currentShift;
  console.log(shiftId , targetShift);

  if (!targetShift) return;
  
  await loadCloseShiftModal(targetShift);
  openModal('modal-close-shift');
}

async function getShiftById(shiftId) {
  try {
    const d = await api(`/shifts/${shiftId}`);
    return d.shift;
  } catch (e) {
    showToast(e.message, 'error');
    return null;
  }
}

async function loadCloseShiftModal(shift) {
  const s = shift.summary;
  
  document.getElementById('close-shift-open-cash').textContent = `${formatCurrency(shift.openCash)}`;
  document.getElementById('close-shift-cash').textContent = `${formatCurrency(s?.cashRevenue || 0)}`;
  document.getElementById('close-shift-card').textContent = `${formatCurrency(s?.cardRevenue || 0)}`;
  document.getElementById('close-shift-online').textContent = `${formatCurrency(s?.onlineRevenue || 0)}`;
  document.getElementById('close-shift-gift').textContent = s?.giftOrders || 0;
  document.getElementById('close-shift-discount').textContent = `${formatCurrency(s?.discountTotal || 0)}`;
  document.getElementById('close-shift-total').textContent = `${formatCurrency(s?.totalRevenue || 0)}`;
  
  const expectedCash = shift.openCash + (s?.cashRevenue || 0);
  document.getElementById('close-shift-expected-cash').textContent = `${formatCurrency(expectedCash)}`;
  
  document.getElementById('close-shift-actual-cash').value = expectedCash;
  document.getElementById('close-shift-notes').value = shift.notes || '';
  document.getElementById('shift-difference-wrap').style.display = 'none';
  calcShiftDifference();
}

function calcShiftDifference() {
  const expected = parseFloat(document.getElementById('close-shift-expected-cash').textContent.replace(/[^\d.-]/g, '')) || 0;
  const actual = parseFloat(document.getElementById('close-shift-actual-cash').value) || 0;
  const diff = actual - expected;
  
  const wrap = document.getElementById('shift-difference-wrap');
  const diffEl = document.getElementById('shift-difference');
  
  if (Math.abs(diff) > 0.01) {
    wrap.style.display = 'flex';
    diffEl.textContent = `${diff >= 0 ? '+' : ''}${formatCurrency(Math.abs(diff))}`;
    diffEl.style.color = diff >= 0 ? 'var(--success)' : 'var(--danger)';
  } else {
    wrap.style.display = 'none';
  }
}

async function confirmCloseShift() {
  checkCurrentShift()
  const actualCash = parseFloat(document.getElementById('close-shift-actual-cash').value) || 0;
  const notes = document.getElementById('close-shift-notes').value.trim();
  const shiftId = currentShift?.id;
  console.log(shiftId);
  
  const deviceToken = localStorage.getItem('km_device_token');
  
  if (!shiftId) {
    showToast('خطأ: لا توجد وردية للإغلاق', 'error');
    return;
  }
  
  if (!confirm('هل أنت متأكد من إغلاق الوردية وطباعة التقرير النهائي؟')) return;
    
  try {
    // console.log(deviceToken);
    
    const d = await api(`/shifts/${shiftId}/close`, 'PUT', {
      actualCash,
      notes,
      deviceToken
    });
    
    currentShift = null;
    closeModal('modal-close-shift');
    updateShiftUI();
    loadShifts();
    showToast('✅ تم إغلاق الوردية بنجاح', 'success');
    printShiftReport(d.shift);
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ===== X REPORT =====
async function printXReport() {
  checkCurrentShift()

  if (!currentShift) {
    showToast('لا توجد وردية مفتوحة', 'error');
    return;
  }
  
  try {
    const d = await api(`/shifts/${currentShift.id}/x-report`);
    printShiftReport(d.shift, true);
    showToast('🖨️ تم طباعة تقرير X', 'success');
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ===== LOAD SHIFTS TABLE (الجدول الكامل) =====

function calcTwoFreaks(freak1, freak2) {
    const toEnglish = str => {
        const map = {'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9'};
        return str.replace(/[٠-٩]/g, c => map[c]);
    };

    // تنظيف التاريخ
    const cleanDate = str => {
        let clean = toEnglish(str);
        clean = clean.replace('،', ',');
        
        // الأشهر
        const months = {
            'يناير':'Jan','فبراير':'Feb','مارس':'Mar','أبريل':'Apr',
            'مايو':'May','يونيو':'Jun','يوليو':'Jul','أغسطس':'Aug',
            'سبتمبر':'Sep','أكتوبر':'Oct','نوفمبر':'Nov','ديسمبر':'Dec'
        };
        
        for(let [ar,en] of Object.entries(months)) {
            clean = clean.replace(new RegExp(ar,'gi'), en);
        }
        
        // AM/PM
        clean = clean.replace(/م/gi,'PM').replace(/ص/gi,'AM');
        return clean;
    };

    try {
        const date1 = new Date(cleanDate(freak1));
        const date2 = new Date(cleanDate(freak2));
        
        const diffMs = Math.abs(date2 - date1);
        const hours = Math.floor(diffMs / 3600000);
        const minutes = Math.floor((diffMs % 3600000) / 60000);
        
        return {
            hours, 
            minutes,
            total: `${hours}س ${minutes}د`,
            totalMinutes: hours*60 + minutes
        };
        
    } catch(e) {
        return { error: 'خطأ في التاريخ' };
    }
}
async function loadShifts() {
  const filter = document.getElementById('shift-filter')?.value || 'today';
  const statusFilter = document.getElementById('shift-status-filter')?.value || '';
  
  try {
    const tbody = document.getElementById('shifts-body');
    if (!tbody) return;
    
    tbody.innerHTML = `
      <tr><td colspan="15" class="empty-state">
        <div class="icon">⏳</div><p>جاري التحميل...</p>
      </td></tr>`;

    const params = new URLSearchParams({
      filter,
      status: statusFilter
    });
    
    const d = await api(`/shifts?${params}`);
    const shifts = d.shifts || [];
   console.log(d);
   
    // تحديث تاريخ العنوان
    const dateEl = document.getElementById('shifts-date');
    if (dateEl) {
      dateEl.textContent = filter === 'today' ? 
        new Date().toLocaleDateString('ar-EG') : '';
    }
    
    // تحديث الملخص
    const summary = d.summary || {};
    document.getElementById('shifts-today-count').textContent = summary.todayCount || '0';
    document.getElementById('shifts-today-revenue').textContent = formatCurrency(summary.todayRevenue || 0);
    document.getElementById('shifts-today-orders').textContent = summary.todayOrders || '0';
    document.getElementById('shifts-open-drawers').textContent = summary.openDrawers || '0';
    
    if (shifts.length === 0) {
      tbody.innerHTML = `
        <tr><td colspan="15" class="empty-state">
          <div class="icon">📋</div>
          <p>لا توجد ورديات${statusFilter ? ' بهذه الحالة' : ''}</p>
        </td></tr>`;
      return;
    }
    
    tbody.innerHTML = shifts.map((shift, i) => {
      const s = shift.summary || {};
const duration=(f1,f2)=>{
    const n=s=>s.replace(/[٠-٩]/g,c=>'0123456789'['٠١٢٣٤٥٦٧٨٩'.indexOf(c)])
    const c=s=>n(s).replace('،',',').replace(/يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر/gi,m=>'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')['يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر'.split(' ').indexOf(m)]).replace(/م/gi,'PM').replace(/ص/gi,'AM')
    try{
      const d1=new Date(c(f1)),d2=new Date(c(f2))
      const h=Math.floor(Math.abs(d2-d1)/36e5),m=Math.floor((Math.abs(d2-d1)%36e5)/6e4)
      return`${h}س ${m}د`
    }catch{return'خطأ'}
}
      
      const isOpen = shift.isOpen;
      // console.log(shift);
      
      return `
        <tr>
          <td>${(i + 1)}</td>
          <td>${shift.openedByName || 'غير محدد'}</td>
          <td>${formatDateTime(shift.openedAt)}</td>
          <td>${shift.closedAt ? formatDateTime(shift.closedAt) : '—'}</td>
          <td>${duration(formatDateTime(shift.openedAt),formatDateTime(shift.closedAt))}</td>
          <td>${formatCurrency(shift.openCash)}</td>
          <td>${formatCurrency(s.totalRevenue || 0)}</td>
          <td>${s.totalOrders || 0}</td>
          <td>${formatCurrency(s.cashRevenue || 0)}</td>
          <td>${formatCurrency(s.cardRevenue || 0)}</td>
          <td>${formatCurrency(s.onlineRevenue || 0)}</td>
          <td>${s.giftOrders || 0}</td>
          <td>${formatCurrency(s.discountTotal || 0)}</td>
          <td>
            <span class="status status-${shift.status}">
              ${isOpen ? '🟢 مفتوحة' : '🔴 مغلقة'}
            </span>
          </td>
          <td>
            ${isOpen ? `
              <div class="btn-group">
                <button class="btn btn-danger btn-xs" onclick="closeShift(${shift.id})">
                  🔒 إغلاق
                </button>
              </div>
            ` : ''}
            <div class="btn-group">
              <button class="btn btn-ghost btn-xs" onclick="showShiftDetail(${shift.id})" title="تفاصيل">
                👁️
              </button>
              <button class="btn btn-ghost btn-xs" onclick="printShiftReportById(${shift.id})" title="طباعة">
                🖨️
              </button>
            </div>
          </td>
        </tr>`;
    }).join('');
  } catch (e) {
    console.error('loadShifts error:', e);
    const tbody = document.getElementById('shifts-body');
    if (tbody) {
      tbody.innerHTML = `
        <tr><td colspan="15" class="empty-state">
          <div class="icon">❌</div>
          <p>خطأ في تحميل الورديات</p>
        </td></tr>`;
    }
    showToast('خطأ في تحميل الورديات', 'error');
  }
}

function formatDateTime(dateStr) {
  return new Date(dateStr).toLocaleString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// ===== SHIFT DETAILS MODAL =====
async function showShiftDetail(shiftId) {
  try {
    const d = await api(`/shifts/${shiftId}`);
    const shift = d.shift;
    
    document.getElementById('shift-detail-title').textContent = `تفاصيل الوردية #${shift.id}`;
    
    const s = shift.summary;
    document.getElementById('shift-detail-body').innerHTML = `
      <div style="background:var(--surface2); border-radius:var(--radius-sm); padding:20px;">
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:16px;">
          <div>
            <div style="font-size:12px; color:var(--text-muted);">م/تشغيل</div>
            <div style="font-weight:600;">${shift.openedByName || '—'}</div>
          </div>
          <div>
            <div style="font-size:12px; color:var(--text-muted);">الحالة</div>
            <span class="status status-${shift.status}">
              ${shift.status === 'open' ? '🟢 مفتوحة' : '🔴 مغلقة'}
            </span>
          </div>
          <div>
            <div style="font-size:12px; color:var(--text-muted);">فتح</div>
            <div>${formatDateTime(shift.openedAt)}</div>
          </div>
          ${shift.closedAt ? `
            <div>
              <div style="font-size:12px; color:var(--text-muted);">إغلاق</div>
              <div>${formatDateTime(shift.closedAt)}</div>
            </div>
          ` : ''}
        </div>
        
        <div style="display:grid; grid-template-columns:repeat(2,1fr); gap:12px; margin-bottom:16px;">
          <div class="stat-card-mini">
            <div>رصيد البداية</div>
            <div>${formatCurrency(shift.openCash)}</div>
          </div>
          <div class="stat-card-mini">
            <div>المبيعات</div>
            <div>${formatCurrency(s.totalRevenue || 0)}</div>
          </div>
          <div class="stat-card-mini">
            <div>الأوردرات</div>
            <div>${s.totalOrders || 0}</div>
          </div>
          <div class="stat-card-mini">
            <div>الخصومات</div>
            <div>${formatCurrency(s.discountTotal || 0)}</div>
          </div>
        </div>
        
        <div style="padding:12px; background:var(--surface); border-radius:var(--radius-sm);">
          <div style="display:flex; gap:12px; font-size:13px;">
            <div>💵 كاش: <strong>${formatCurrency(s.cashRevenue || 0)}</strong></div>
            <div>💳 فيزا: <strong>${formatCurrency(s.cardRevenue || 0)}</strong></div>
            <div>📱 أونلاين: <strong>${formatCurrency(s.onlineRevenue || 0)}</strong></div>
          </div>
        </div>
        
        ${shift.notes ? `
          <div style="margin-top:16px; padding:12px; background:var(--warning/0.1); border-radius:var(--radius-sm);">
            <div style="font-size:12px; color:var(--text-muted);">الملاحظات</div>
            <div>${shift.notes}</div>
          </div>
        ` : ''}
      </div>
    `;
    
    openModal('modal-shift-detail');
  } catch (e) {
    showToast(e.message, 'error');
  }
}

async function printShiftReportById(shiftId) {
  try {
    const d = await api(`/shifts/${shiftId}`);
    printShiftReport(d.shift);
    closeModal('modal-shift-detail');
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ===== PRINT SHIFT REPORT (تابع) =====
function printShiftReport(shift, isXReport = false) {
  const s = shift.summary || {};
  const reportType = isXReport ? 'تقرير X (مؤقت)' : 'تقرير إغلاق الوردية Z';
  console.log(shift);
  
  const win = window.open('', '_blank', 'width=420,height=750');
  win.document.write(`
    <!DOCTYPE html>
    <html dir="rtl">
    <head>
      <meta charset="UTF-8">
      <title>${reportType}</title>
      <style>
        * { margin:0; padding:0; box-sizing:border-box; }
        body { 
          font-family:'Courier New', monospace; 
          font-size:13px; 
          padding:20px; 
          direction:rtl; 
          line-height:1.3;
          color:#000;
        }
        h2 { 
          text-align:center; 
          font-size:18px; 
          font-weight:bold; 
          margin:10px 0 5px 0;
        }
        .sub { 
          text-align:center; 
          color:#333; 
          font-size:12px; 
          margin-bottom:15px; 
        }
        hr { 
          border:none; 
          border-top:2px dashed #333; 
          margin:12px 0; 
        }
        .row { 
          display:flex; 
          justify-content:space-between; 
          padding:3px 0; 
          font-size:13px; 
        }
        .row.bold { 
          font-weight:bold; 
          font-size:14px; 
          padding:5px 0;
        }
        .row.total { 
          font-size:16px; 
          font-weight:bold; 
          border-top:3px double #000; 
          padding-top:8px; 
          margin-top:6px;
          background:#f9f9f9;
        }
        .center { text-align:center; }
        .orders { 
          font-size:11px; 
          color:#666; 
          margin:8px 0;
          word-break: break-all;
        }
        .footer { 
          margin-top:20px; 
          font-size:11px; 
          color:#666;
          text-align:center;
          border-top:1px solid #ccc;
          padding-top:10px;
        }
        @media print {
          body { padding:10px; }
        }
      </style>
    </head>
    <body>
      <h2>🍽️ خدمة مطعمك</h2>
      <div class="sub">${reportType}</div>
      <hr/>
      
      <div class="row"><span>رقم الوردية</span><span>#${shift.id}</span></div>
      <div class="row"><span>فتح الوردية</span><span>${formatDateTime(shift.openedAt)}</span></div>
      ${shift.closedAt ? `<div class="row"><span>إغلاق الوردية</span><span>${formatDateTime(shift.closedAt)}</span></div>` : ''}
      <div class="row"><span>م/تشغيل</span><span>${shift.openedByName || 'غير محدد'}</span></div>
      ${shift.notes ? `<div class="row"><span>ملاحظات</span><span>${shift.notes}</span></div>` : ''}
      <hr/>
      
      <div class="row bold"><span>إجمالي الأوردرات</span><span>${s.totalOrders || 0}</span></div>
      <div class="row"><span>🎁 أوردرات ضيافة</span><span>${s.giftOrders || 0}</span></div>
      <div class="row"><span>💰 إجمالي الخصومات</span><span>${formatCurrency(s.discountTotal || 0)}</span></div>
      <hr/>
      
      <div class="row"><span>💵 كاش</span><span>${formatCurrency(s.cashRevenue || 0)}</span></div>
      <div class="row"><span>💳 فيزا/كارت</span><span>${formatCurrency(s.cardRevenue || 0)}</span></div>
      <div class="row"><span>📱 أونلاين</span><span>${formatCurrency(s.onlineRevenue || 0)}</span></div>
      <div class="row total"><span>الإجمالي الكلي</span><span>${formatCurrency(s.totalRevenue || 0)}</span></div>
      
      ${shift.closedAt && shift.actualCash !== undefined ? `
        <hr/>
        <div class="row bold"><span>رصيد البداية</span><span>${formatCurrency(shift.openCash)}</span></div>
        <div class="row"><span>الكاش المتوقع</span><span>${formatCurrency(shift.openCash + (s.cashRevenue || 0))}</span></div>
        <div class="row"><span>الكاش الفعلي</span><span>${formatCurrency(shift.actualCash)}</span></div>
        <div class="row total">
          <span>الفرق</span>
          <span style="color:${(shift.actualCash - (shift.openCash + (s.cashRevenue || 0))) >= 0 ? '#090' : '#d00'};">
            ${formatCurrency(shift.actualCash - (shift.openCash + (s.cashRevenue || 0)))}
          </span>
        </div>
      ` : ''}
      
      ${s.orderNumbers && s.orderNumbers.length ? `
        <hr/>
        <div class="center" style="font-size:12px;color:#666;margin-bottom:6px;">أرقام الأوردرات</div>
        <div class="orders center">${s.orderNumbers.join(' • ')}</div>
      ` : ''}
      
      <div class="footer">
        شكراً لجهودكم ❤️<br>
        تم الطباعة في: ${new Date().toLocaleString('ar-EG')}
      </div>
    </body>
    </html>`);
  
  win.document.close();
  setTimeout(() => win.print(), 500);
  setTimeout(() => win.close(), 1000);
}

// ===== OPEN DRAWER =====
async function openDrawer() {
  try {
    if (!currentShift) {
      showToast('لا توجد وردية مفتوحة', 'error');
      return;
    }
    await api('/shifts/open-drawer', 'POST');
    showToast('🗄️ تم فتح الدرج', 'success');
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ===== INITIALIZATION =====
async function initShiftsSection() {
  await checkCurrentShift();
  await loadShifts();
}

// Auto-init when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initShiftsSection);
} else {
  initShiftsSection();
}

// Export functions globally for onclick handlers
window.loadShifts = loadShifts;
window.init = init;
window.closeShift = closeShift;
window.confirmOpenShift = confirmOpenShift;
window.confirmCloseShift = confirmCloseShift;
window.printXReport = printXReport;
window.showShiftDetail = showShiftDetail;
window.printShiftReportById = printShiftReportById;
window.openDrawer = openDrawer;
window.calcShiftDifference = calcShiftDifference;
window.updateOpenShiftPreview = updateOpenShiftPreview;