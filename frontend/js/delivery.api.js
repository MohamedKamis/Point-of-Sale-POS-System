// ============================================================
//  delivery.js  —  Delivery Panel (مع دعم الصور)
// ============================================================

// ── State ────────────────────────────────────────────────
let _ridersData = [];
let _riderFilter = 'all';
let _editingId = null;

// ════════════════════════════════════════════════════════
//  دالة خاصة لرفع البيانات والصور (FormData)
// ════════════════════════════════════════════════════════
async function uploadRiderData(formData, isEdit = false, id = null) {
  const token = localStorage.getItem('token');
  const url = isEdit ? `${API}/riders/${id}` : `${API}/riders`;
  
  const opts = {
    method: isEdit ? 'PUT' : 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: formData
  };
  
  const res = await fetch(url, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'خطأ في الطلب');
  return data;
}

// ════════════════════════════════════════════════════════
//  TABS
// ════════════════════════════════════════════════════════
function switchDeliveryTab(tab) {
  const listPanel = document.getElementById('dpanel-list');
  const addPanel = document.getElementById('dpanel-add');
  const listTab = document.getElementById('dtab-list');
  const addTab = document.getElementById('dtab-add');
  
  if (listPanel) listPanel.style.display = tab === 'list' ? 'block' : 'none';
  if (addPanel) addPanel.style.display = tab === 'add' ? 'block' : 'none';
  if (listTab) listTab.classList.toggle('active', tab === 'list');
  if (addTab) addTab.classList.toggle('active', tab === 'add');
  
  if (tab === 'list') loadRiders();
}

// ════════════════════════════════════════════════════════
//  LIST — تحميل وعرض
// ════════════════════════════════════════════════════════
async function loadRiders() {
  const tbody = document.getElementById('riders-body');
  if (tbody) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><p>جاري التحميل...</p></td></tr>';
  }

  try {
    let url = '/riders';
    const params = new URLSearchParams();
    
    if (_riderFilter !== 'all') {
      params.set('is_active', _riderFilter === 'active');
    }

    const search = (document.getElementById('rider-search')?.value || '').trim();
    if (search) params.set('search', search);
    
    if (params.toString()) url += `?${params.toString()}`;
    
    const data = await api(url);
    _ridersData = data.riders || [];
    renderRiders();
  } catch (err) {
    console.warn('API failed, using placeholder data:', err);
    _ridersData = [
      { id: 1, name: 'أحمد محمود', phone: '01012345678', vehicle_type: 'motorcycle', salary_type: 'commission', is_active: true, photo_url: null },
      { id: 2, name: 'خالد إبراهيم', phone: '01198765432', vehicle_type: 'scooter', salary_type: 'fixed', is_active: true, photo_url: null },
      { id: 3, name: 'محمد علي', phone: '01567890123', vehicle_type: 'bicycle', salary_type: 'both', is_active: false, photo_url: null },
    ];
    renderRiders();
  }
}

function renderRiders() {
  const search = (document.getElementById('rider-search')?.value || '').toLowerCase();
  const tbody = document.getElementById('riders-body');
  if (!tbody) return;
  
  const rows = _ridersData.filter(r => {
    const matchStatus = _riderFilter === 'all' ||
      (_riderFilter === 'active' && r.is_active) ||
      (_riderFilter === 'inactive' && !r.is_active);
    const matchSearch = !search ||
      (r.name || '').toLowerCase().includes(search) ||
      (r.phone || '').includes(search);
    return matchStatus && matchSearch;
  });

  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><p>لا يوجد طيارين</p></td></tr>';
    return;
  }

  const vehicleLabel = { motorcycle: '🏍️ موتوسيكل', bicycle: '🚲 عجلة', scooter: '🛵 سكوتر' };
  const salaryLabel = { fixed: 'ثابت', commission: 'عمولة', both: 'ثابت + عمولة' };

  tbody.innerHTML = rows.map(r => {
    const initials = (r.name || '').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    const avatar = r.photo_url
      ? `<img src="${r.photo_url}" style="width:34px;height:34px;border-radius:50%;object-fit:cover;" />`
      : `<div style="width:34px;height:34px;border-radius:50%;background:#e8f0fe;color:#3a6bc9;
                     display:flex;align-items:center;justify-content:center;
                     font-size:13px;font-weight:600;">${initials}</div>`;

    const badge = r.is_active
      ? '<span style="background:#e6f4ee;color:#1a7a4a;font-size:11px;font-weight:500;padding:3px 10px;border-radius:99px;">نشط</span>'
      : '<span style="background:#f5f5f5;color:#888;font-size:11px;font-weight:500;padding:3px 10px;border-radius:99px;">غير نشط</span>';

    // داخل renderRiders، في قسم الأزرار
return `<tr>
  <td>${avatar}</td>
  <td style="font-weight:500;">${escapeHtml(r.name || '')}</td>
  <td dir="ltr" style="font-size:13px;">${escapeHtml(r.phone || '')}</td>
  <td style="font-size:13px;">${vehicleLabel[r.vehicle_type] || '—'}</td>
  <td style="font-size:13px;">${salaryLabel[r.salary_type] || '—'}</td>
  <td>${badge}</td>
  <td>
    <div style="display:flex; gap:6px; flex-wrap:wrap;">
      <button class="btn btn-sm" onclick="dEditRider(${r.id})" title="تعديل" style="font-size:12px;padding:4px 8px;">✏️</button>
      <button class="btn btn-sm" onclick="dToggleActive(${r.id}, ${r.is_active})" title="${r.is_active ? 'تعطيل' : 'تفعيل'}" style="font-size:12px;padding:4px 8px;">${r.is_active ? '🔴' : '🟢'}</button>
      <button class="btn btn-sm" onclick="dDeleteRider(${r.id})" title="حذف" style="font-size:12px;padding:4px 8px;color:#e24b4a;">🗑️</button>
      <button class="btn btn-sm" onclick="exportRiderToPDFById(${r.id})" title="تصدير PDF" style="font-size:12px;padding:4px 8px;background:#0F6E56;color:white;">📄 PDF</button>
    </div>
  </td>
`; 
  }).join('');
}

function filterRiders() {
  renderRiders();
}

function filterByStatus(s) {
  _riderFilter = s;
  ['all', 'active', 'inactive'].forEach(k => {
    const btn = document.getElementById(`rfil-${k}`);
    if (btn) {
      btn.className = k === s ? 'btn btn-primary' : 'btn';
      btn.style.fontSize = '12px';
      btn.style.padding = '6px 14px';
    }
  });
  renderRiders();
}

// ════════════════════════════════════════════════════════
//  TOGGLE ACTIVE
// ════════════════════════════════════════════════════════
async function dToggleActive(id, currentStatus) {
  const label = currentStatus ? 'تعطيل' : 'تفعيل';
  if (!confirm(`هل تريد ${label} هذا الطيار؟`)) return;
  try {
    await api(`/riders/${id}/toggle`, 'PATCH');
    await loadRiders();
  } catch (err) {
    const rider = _ridersData.find(r => r.id === id);
    if (rider) rider.is_active = !currentStatus;
    renderRiders();
    alert(`⚠️ ${err.message}\nتم التعديل محلياً فقط`);
  }
}

// ════════════════════════════════════════════════════════
//  DELETE
// ════════════════════════════════════════════════════════
async function dDeleteRider(id) {
  if (!confirm('هل تريد حذف هذا الطيار؟ لا يمكن التراجع.')) return;
  try {
    await api(`/riders/${id}`, 'DELETE');
    await loadRiders();
  } catch (err) {
    _ridersData = _ridersData.filter(r => r.id !== id);
    renderRiders();
    alert(`⚠️ ${err.message}\nتم الحذف محلياً فقط`);
  }
}

// ════════════════════════════════════════════════════════
//  FORM — مساعدات
// ════════════════════════════════════════════════════════
function dToggleCommission(sel) {
  const wrap = document.getElementById('d-commission-wrap');
  if (wrap) {
    wrap.style.display = (sel.value === 'commission' || sel.value === 'both') ? 'block' : 'none';
  }
}

function dLimitNID(input) {
  if (input) input.value = input.value.replace(/\D/g, '').slice(0, 14);
}

function dClearErr(fieldId) {
  const field = document.getElementById(fieldId);
  if (!field) return;
  const input = field.querySelector('input,select,textarea');
  if (input) input.style.borderColor = '';
  const errId = fieldId.replace('dfield-', 'derr-');
  const errEl = document.getElementById(errId);
  if (errEl) errEl.style.display = 'none';
}

function dShowErr(fieldId, msg) {
  const field = document.getElementById(fieldId);
  if (!field) return;
  const input = field.querySelector('input,select,textarea');
  if (input) input.style.borderColor = '#e24b4a';
  const errId = fieldId.replace('dfield-', 'derr-');
  const errEl = document.getElementById(errId);
  if (errEl) {
    if (msg) errEl.textContent = msg;
    errEl.style.display = 'block';
  }
}

function dPreviewImg(input, previewId, nameId) {
  const file = input?.files[0];
  if (!file) return;
  const img = document.getElementById(previewId);
  const name = document.getElementById(nameId);
  const reader = new FileReader();
  reader.onload = e => {
    if (img) {
      img.src = e.target.result;
      img.style.display = 'block';
    }
  };
  reader.readAsDataURL(file);
  if (name) {
    name.textContent = file.name;
    name.style.display = 'block';
  }
}

function dUpdateStatus(chk) {
  const badge = document.getElementById('rider-status-badge');
  const dot = document.getElementById('rider-status-dot');
  const txt = document.getElementById('rider-status-text');
  const track = document.getElementById('d-toggle-track');
  const thumb = document.getElementById('d-toggle-thumb');

  if (chk.checked) {
    if (badge) { badge.style.background = '#e6f4ee'; badge.style.color = '#1a7a4a'; }
    if (dot) dot.style.background = '#1D9E75';
    if (txt) txt.textContent = 'نشط';
    if (track) track.style.background = '#1D9E75';
    if (thumb) thumb.style.transform = 'translateX(20px)';
  } else {
    if (badge) { badge.style.background = '#f5f5f5'; badge.style.color = '#888'; }
    if (dot) dot.style.background = '#ccc';
    if (txt) txt.textContent = 'غير نشط';
    if (track) track.style.background = '#ccc';
    if (thumb) thumb.style.transform = 'translateX(0)';
  }
}

// ════════════════════════════════════════════════════════
//  FORM — فتح للإضافة أو التعديل
// ════════════════════════════════════════════════════════
function dOpenAdd() {
  _editingId = null;
  dResetForm();
  const title = document.getElementById('rider-form-title');
  if (title) title.textContent = 'إضافة طيار جديد';
  switchDeliveryTab('add');
}

async function dEditRider(id) {
  _editingId = id;
  dResetForm();
  const title = document.getElementById('rider-form-title');
  if (title) title.textContent = 'تعديل بيانات الطيار';

  try {
    const data = await api(`/riders/${id}`);
    const rider = data.rider || data;
    fillFormWithRiderData(rider);
    switchDeliveryTab('add');
  } catch (err) {
    const rider = _ridersData.find(r => r.id === id);
    if (rider) {
      fillFormWithRiderData(rider);
      switchDeliveryTab('add');
    } else {
      alert('❌ لم يتم العثور على الطيار');
    }
  }
}

function fillFormWithRiderData(rider) {
  const nameInput = document.getElementById('d-rider-name');
  const phoneInput = document.getElementById('d-rider-phone');
  const nidInput = document.getElementById('d-rider-nid');
  const plateInput = document.getElementById('d-rider-plate');
  const addressInput = document.getElementById('d-rider-address');
  const vehicleSelect = document.getElementById('d-vehicle-type');
  const salarySelect = document.getElementById('d-salary-type');
  const commissionInput = document.getElementById('d-commission-value');

  if (nameInput) nameInput.value = rider.name || '';
  if (phoneInput) phoneInput.value = rider.phone || '';
  if (nidInput) nidInput.value = rider.national_id || '';
  if (plateInput) plateInput.value = rider.plate_number || '';
  if (addressInput) addressInput.value = rider.address || '';
  if (vehicleSelect) vehicleSelect.value = rider.vehicle_type || '';
  if (salarySelect) salarySelect.value = rider.salary_type || '';
  if (commissionInput) commissionInput.value = rider.commission_value || '';

  if (rider.salary_type === 'commission' || rider.salary_type === 'both') {
    const wrap = document.getElementById('d-commission-wrap');
    if (wrap) wrap.style.display = 'block';
  }

  const activeEl = document.getElementById('d-rider-active');
  if (activeEl) {
    activeEl.checked = !!rider.is_active;
    dUpdateStatus(activeEl);
  }

  ['nid', 'license', 'photo'].forEach(key => {
    const urlKey = key === 'nid' ? 'nid_image_url' : key === 'license' ? 'license_image_url' : 'photo_url';
    const prevId = `d-${key}-prev`;
    const nameId = `d-${key}-name`;
    if (rider[urlKey]) {
      const img = document.getElementById(prevId);
      const nm = document.getElementById(nameId);
      if (img) { img.src = rider[urlKey]; img.style.display = 'block'; }
      if (nm) { nm.textContent = 'الملف الحالي'; nm.style.display = 'block'; }
    }
  });
}

// ════════════════════════════════════════════════════════
//  FORM — validate & submit (مع دعم الصور)
// ════════════════════════════════════════════════════════
async function dSubmitForm() {
  let ok = true;
  const name = document.getElementById('d-rider-name')?.value.trim() || '';
  const phone = document.getElementById('d-rider-phone')?.value.trim() || '';
  const nid = document.getElementById('d-rider-nid')?.value.trim() || '';

  if (!name) { dShowErr('dfield-name', 'الاسم مطلوب'); ok = false; }
  if (!/^01[0-9]{9}$/.test(phone)) { dShowErr('dfield-phone', 'رقم غير صحيح (11 رقم يبدأ بـ 01)'); ok = false; }
  if (nid && nid.length !== 14) { dShowErr('dfield-nid', 'يجب أن يكون 14 رقم بالضبط'); ok = false; }
  if (!ok) return;

  const formData = new FormData();
  formData.append('name', name);
  formData.append('phone', phone);
  formData.append('national_id', nid);
  formData.append('address', document.getElementById('d-rider-address')?.value.trim() || '');
  formData.append('plate_number', document.getElementById('d-rider-plate')?.value.trim() || '');
  formData.append('vehicle_type', document.getElementById('d-vehicle-type')?.value || '');
  formData.append('salary_type', document.getElementById('d-salary-type')?.value || '');
  formData.append('commission_value', document.getElementById('d-commission-value')?.value || 0);
  formData.append('is_active', document.getElementById('d-rider-active')?.checked ? 'true' : 'false');

  const nidFiles = document.getElementById('d-nid-upload')?.files || [];
  const licFile = document.getElementById('d-license-upload')?.files[0];
  const photoFile = document.getElementById('d-photo-upload')?.files[0];
  
  for (let i = 0; i < nidFiles.length; i++) {
    formData.append('nid_image', nidFiles[i]);
  }
  if (licFile) formData.append('license_image', licFile);
  if (photoFile) formData.append('photo', photoFile);

  const saveBtn = document.querySelector('[onclick="dSubmitForm()"]');
  if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = '⏳ جاري الحفظ...'; }

  try {
    if (_editingId) {
      await uploadRiderData(formData, true, _editingId);
    } else {
      await uploadRiderData(formData, false);
    }
    dResetForm();
    await loadRiders();
    switchDeliveryTab('list');
    alert('✅ تم حفظ البيانات بنجاح');
  } catch (err) {
    alert(`❌ ${err.message}`);
  } finally {
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = '💾 حفظ الطيار'; }
  }
}

// ════════════════════════════════════════════════════════
//  FORM — reset
// ════════════════════════════════════════════════════════
function dResetForm() {
  _editingId = null;
  
  ['d-rider-name', 'd-rider-phone', 'd-rider-nid', 'd-rider-plate',
    'd-rider-address', 'd-commission-value'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });

  ['d-vehicle-type', 'd-salary-type'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });

  const wrap = document.getElementById('d-commission-wrap');
  if (wrap) wrap.style.display = 'none';

  ['d-nid-prev', 'd-license-prev', 'd-photo-prev'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.src = ''; el.style.display = 'none'; }
  });
  ['d-nid-name', 'd-license-name', 'd-photo-name'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.textContent = ''; el.style.display = 'none'; }
  });
  ['d-nid-upload', 'd-license-upload', 'd-photo-upload'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });

  const activeEl = document.getElementById('d-rider-active');
  if (activeEl) { activeEl.checked = true; dUpdateStatus(activeEl); }
  
  ['dfield-name', 'dfield-phone', 'dfield-nid'].forEach(dClearErr);
  
  const title = document.getElementById('rider-form-title');
  if (title) title.textContent = 'إضافة طيار جديد';
}

// ════════════════════════════════════════════════════════
//  Utility
// ════════════════════════════════════════════════════════
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ════════════════════════════════════════════════════════
//  Auto-load when delivery tab opens
// ════════════════════════════════════════════════════════
(function hookSettingsTab() {
  const origSwitch = window.switchSettingsTab;
  window.switchSettingsTab = function(tab) {
    if (typeof origSwitch === 'function') origSwitch(tab);
    if (tab === 'delivery') {
      switchDeliveryTab('list');
    }
  };
})();

// تصدير الدوال للاستخدام في الـ HTML
window.switchDeliveryTab = switchDeliveryTab;
window.loadRiders = loadRiders;
window.filterRiders = filterRiders;
window.filterByStatus = filterByStatus;
window.dToggleActive = dToggleActive;
window.dDeleteRider = dDeleteRider;
window.dEditRider = dEditRider;
window.dOpenAdd = dOpenAdd;
window.dToggleCommission = dToggleCommission;
window.dLimitNID = dLimitNID;
window.dClearErr = dClearErr;
window.dShowErr = dShowErr;
window.dPreviewImg = dPreviewImg;
window.dUpdateStatus = dUpdateStatus;
window.dSubmitForm = dSubmitForm;
window.dResetForm = dResetForm;

// bdf code ------------------------------------->
// ════════════════════════════════════════════════════════
// ════════════════════════════════════════════════════════
//  EXPORT — تصدير بيانات طيار واحد كـ PDF
// ════════════════════════════════════════════════════════

// تصدير طيار واحد كـ PDF (عن طريق الطباعة)
function exportRiderToPDF(rider) {
  if (!rider) {
    alert('❌ لا توجد بيانات للتصدير');
    return;
  }

  const printWindow = window.open('', '_blank');
  
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>بيانات الطيار - ${rider.name}</title>
      <style>
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        body {
          font-family: 'Arial', sans-serif;
          padding: 40px;
          direction: rtl;
          background: white;
        }
        .container {
          max-width: 700px;
          margin: 0 auto;
          background: white;
        }
        .header {
          text-align: center;
          margin-bottom: 30px;
          padding-bottom: 15px;
          border-bottom: 3px solid #0F6E56;
        }
        .header h1 {
          color: #0F6E56;
          font-size: 24px;
          margin-bottom: 8px;
        }
        .header p {
          color: #666;
          font-size: 12px;
        }
        .photo {
          text-align: center;
          margin-bottom: 25px;
        }
        .photo img {
          width: 120px;
          height: 120px;
          border-radius: 50%;
          object-fit: cover;
          border: 3px solid #0F6E56;
        }
        .info-card {
          background: #f9f9f9;
          border-radius: 12px;
          padding: 20px;
          margin-bottom: 20px;
        }
        .info-row {
          display: flex;
          padding: 10px 0;
          border-bottom: 1px solid #eee;
        }
        .info-row:last-child {
          border-bottom: none;
        }
        .label {
          font-weight: bold;
          width: 140px;
          color: #333;
        }
        .value {
          flex: 1;
          color: #555;
        }
        .status-badge {
          display: inline-block;
          padding: 4px 12px;
          border-radius: 20px;
          font-size: 12px;
          font-weight: bold;
        }
        .status-active {
          background: #e6f4ee;
          color: #1a7a4a;
        }
        .status-inactive {
          background: #f5f5f5;
          color: #888;
        }
        .footer {
          text-align: center;
          margin-top: 30px;
          padding-top: 15px;
          border-top: 1px solid #ddd;
          font-size: 10px;
          color: #999;
        }
        @media print {
          body {
            padding: 20px;
          }
          .no-print {
            display: none;
          }
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>📋 بيانات الطيار</h1>
          <p>تاريخ التصدير: ${new Date().toLocaleString('ar-EG')}</p>
        </div>
        
        ${rider.photo_url ? `<div class="photo"><img src="${rider.photo_url}" alt="صورة الطيار" /></div>` : '<div class="photo"><div style="width:120px;height:120px;border-radius:50%;background:#e8f0fe;margin:0 auto;display:flex;align-items:center;justify-content:center;font-size:40px;color:#3a6bc9;">👤</div></div>'}
        
        <div class="info-card">
          <div class="info-row">
            <div class="label">الاسم:</div>
            <div class="value">${escapeHtml(rider.name || '')}</div>
          </div>
          <div class="info-row">
            <div class="label">رقم الهاتف:</div>
            <div class="value">${escapeHtml(rider.phone || '')}</div>
          </div>
          <div class="info-row">
            <div class="label">الرقم القومي:</div>
            <div class="value">${escapeHtml(rider.national_id || '—')}</div>
          </div>
          <div class="info-row">
            <div class="label">العنوان:</div>
            <div class="value">${escapeHtml(rider.address || '—')}</div>
          </div>
          <div class="info-row">
            <div class="label">رقم اللوحة:</div>
            <div class="value">${escapeHtml(rider.plate_number || '—')}</div>
          </div>
        </div>
        
        <div class="info-card">
          <div class="info-row">
            <div class="label">نوع المركبة:</div>
            <div class="value">${getVehicleTypeArabic(rider.vehicle_type)}</div>
          </div>
          <div class="info-row">
            <div class="label">نوع الراتب:</div>
            <div class="value">${getSalaryTypeArabic(rider.salary_type)}</div>
          </div>
          <div class="info-row">
            <div class="label">قيمة العمولة:</div>
            <div class="value">${rider.commission_value || 0} ج.م</div>
          </div>
          <div class="info-row">
            <div class="label">الحالة:</div>
            <div class="value">
              <span class="status-badge ${rider.is_active ? 'status-active' : 'status-inactive'}">
                ${rider.is_active ? '✅ نشط' : '⛔ غير نشط'}
              </span>
            </div>
          </div>
        </div>
        
        <div class="footer">
          <p>تم التصدير من نظام إدارة الطيارين</p>
        </div>
      </div>
      <script>
        window.onload = function() {
          window.print();
          setTimeout(function() { window.close(); }, 1000);
        }
      </script>
    </body>
    </html>
  `;
  
  printWindow.document.write(html);
  printWindow.document.close();
}

// دالة لجلب بيانات الطيار وتصديرها PDF
async function exportRiderToPDFById(id) {
  try {
    // جلب أحدث البيانات من الـ API
    const data = await api(`/riders/${id}`);
    const rider = data.rider || data;
    exportRiderToPDF(rider);
  } catch (err) {
    // لو فشل الـ API، جيب من البيانات المحلية
    const rider = _ridersData.find(r => r.id === id);
    if (rider) {
      exportRiderToPDF(rider);
    } else {
      alert('❌ لم يتم العثور على بيانات الطيار');
    }
  }
}
function getVehicleTypeArabic(type) {
  const types = {
    motorcycle: 'موتوسيكل',
    bicycle: 'عجلة',
    scooter: 'سكوتر'
  };
  return types[type] || type || '—';
}

function getSalaryTypeArabic(type) {
  const types = {
    fixed: 'ثابت',
    commission: 'عمولة',
    both: 'ثابت + عمولة'
  };
  return types[type] || type || '—';
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// تصدير الدوال للاستخدام في الـ HTML
window.exportRiderToPDFById = exportRiderToPDFById;
window.exportRiderToPDF = exportRiderToPDF;
window.getVehicleTypeArabic = getVehicleTypeArabic;
window.getSalaryTypeArabic = getSalaryTypeArabic;
window.escapeHtml = escapeHtml;