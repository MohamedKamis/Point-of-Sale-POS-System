function switchDeliveryTab(tab) {
  document.getElementById('dpanel-list').style.display = tab === 'list' ? '' : 'none';
  document.getElementById('dpanel-add').style.display  = tab === 'add'  ? '' : 'none';
  document.getElementById('dtab-list').classList.toggle('active', tab === 'list');
  document.getElementById('dtab-add').classList.toggle('active',  tab === 'add');
  if (tab === 'list') loadRiders();
}

/* ── Riders list (placeholder — اربطه بـ API بعدين) ── */
var _ridersData = [];
var _riderFilter = 'all';

function loadRiders() {
  /* TODO: fetch('/api/riders').then(...) */
  /* بيانات تجريبية */
  _ridersData = [
    { id:1, name:'أحمد محمود', phone:'01012345678', vehicle:'motorcycle', salary_type:'commission', active:true },
    { id:2, name:'خالد إبراهيم', phone:'01198765432', vehicle:'scooter',    salary_type:'fixed',      active:true },
    { id:3, name:'محمد علي',    phone:'01567890123', vehicle:'bicycle',     salary_type:'both',       active:false },
  ];
  renderRiders();
}

function renderRiders() {
  var search = (document.getElementById('rider-search').value || '').toLowerCase();
  var tbody  = document.getElementById('riders-body');
  var rows   = _ridersData.filter(function(r) {
    var matchStatus = _riderFilter === 'all'
      || (_riderFilter === 'active' && r.active)
      || (_riderFilter === 'inactive' && !r.active);
    var matchSearch = !search
      || r.name.toLowerCase().includes(search)
      || r.phone.includes(search);
    return matchStatus && matchSearch;
  });

  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><p>لا يوجد طيارين</p></td></tr>';
    return;
  }

  var vehicleLabel = { motorcycle:'🏍️ موتوسيكل', bicycle:'🚲 عجلة', scooter:'🛵 سكوتر' };
  var salaryLabel  = { fixed:'ثابت', commission:'عمولة', both:'ثابت + عمولة' };

  tbody.innerHTML = rows.map(function(r) {
    var initials = r.name.split(' ').map(function(w){return w[0];}).join('').slice(0,2);
    var badge = r.active
      ? '<span style="background:#e6f4ee;color:#1a7a4a;font-size:11px;font-weight:500;padding:3px 10px;border-radius:99px;">نشط</span>'
      : '<span style="background:#f5f5f5;color:#888;font-size:11px;font-weight:500;padding:3px 10px;border-radius:99px;">غير نشط</span>';
    return '<tr>'
      + '<td><div style="width:34px;height:34px;border-radius:50%;background:#e8f0fe;color:#3a6bc9;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600;">' + initials + '</div></td>'
      + '<td style="font-weight:500;">' + r.name + '</td>'
      + '<td dir="ltr" style="font-size:13px;">' + r.phone + '</td>'
      + '<td style="font-size:13px;">' + (vehicleLabel[r.vehicle] || '—') + '</td>'
      + '<td style="font-size:13px;">' + (salaryLabel[r.salary_type] || '—') + '</td>'
      + '<td>' + badge + '</td>'
      + '<td><div style="display:flex;gap:6px;">'
      + '<button class="btn btn-sm" onclick="dEditRider(' + r.id + ')" title="تعديل" style="font-size:12px;padding:4px 10px;">✏️</button>'
      + '<button class="btn btn-sm" onclick="dDeleteRider(' + r.id + ')" title="حذف" style="font-size:12px;padding:4px 10px;color:#e24b4a;">🗑️</button>'
      + '</div></td>'
      + '</tr>';
  }).join('');
}

function filterRiders() { renderRiders(); }

function filterByStatus(s) {
  _riderFilter = s;
  ['all','active','inactive'].forEach(function(k) {
    var btn = document.getElementById('rfil-' + k);
    btn.className = k === s ? 'btn btn-primary' : 'btn';
    btn.style.fontSize = '12px';
    btn.style.padding  = '6px 14px';
  });
  renderRiders();
}

function dEditRider(id) {
  var r = _ridersData.find(function(x){ return x.id === id; });
  if (!r) return;
  document.getElementById('rider-form-title').textContent = 'تعديل بيانات الطيار';
  document.getElementById('d-rider-name').value  = r.name;
  document.getElementById('d-rider-phone').value = r.phone;
  document.getElementById('d-vehicle-type').value = r.vehicle || '';
  document.getElementById('d-salary-type').value  = r.salary_type || '';
  document.getElementById('d-rider-active').checked = r.active;
  dUpdateStatus(document.getElementById('d-rider-active'));
  switchDeliveryTab('add');
}

function dDeleteRider(id) {
  if (!confirm('هل تريد حذف هذا الطيار؟')) return;
  _ridersData = _ridersData.filter(function(r){ return r.id !== id; });
  renderRiders();
  /* TODO: fetch('/api/riders/' + id, { method:'DELETE' }) */
}

/* ── Form helpers ── */
function dToggleCommission(sel) {
  document.getElementById('d-commission-wrap').style.display =
    (sel.value === 'commission' || sel.value === 'both') ? 'block' : 'none';
}

function dLimitNID(input) {
  input.value = input.value.replace(/\D/g,'').slice(0,14);
}

function dClearErr(fieldId) {
  var field = document.getElementById(fieldId);
  if (!field) return;
  field.querySelector('input,select,textarea').style.borderColor = '';
  var errId = fieldId.replace('dfield-','derr-');
  var errEl = document.getElementById(errId);
  if (errEl) errEl.style.display = 'none';
}

function dShowErr(fieldId, msg) {
  var field = document.getElementById(fieldId);
  if (!field) return;
  field.querySelector('input,select,textarea').style.borderColor = '#e24b4a';
  var errId = fieldId.replace('dfield-','derr-');
  var errEl = document.getElementById(errId);
  if (errEl) { if (msg) errEl.textContent = msg; errEl.style.display = 'block'; }
}

function dPreviewImg(input, previewId, nameId) {
  var file = input.files[0];
  if (!file) return;
  var img  = document.getElementById(previewId);
  var name = document.getElementById(nameId);
  var reader = new FileReader();
  reader.onload = function(e) {
    img.src = e.target.result;
    img.style.display = 'block';
  };
  reader.readAsDataURL(file);
  if (name) { name.textContent = file.name; name.style.display = 'block'; }
}

function dUpdateStatus(chk) {
  var badge = document.getElementById('rider-status-badge');
  var dot   = document.getElementById('rider-status-dot');
  var txt   = document.getElementById('rider-status-text');
  var track = document.getElementById('d-toggle-track');
  var thumb = document.getElementById('d-toggle-thumb');
  if (chk.checked) {
    badge.style.background = '#e6f4ee'; badge.style.color = '#1a7a4a';
    dot.style.background   = '#1D9E75';
    txt.textContent        = 'نشط';
    track.style.background = '#1D9E75';
    thumb.style.transform  = 'translateX(20px)';
  } else {
    badge.style.background = '#f5f5f5'; badge.style.color = '#888';
    dot.style.background   = '#ccc';
    txt.textContent        = 'غير نشط';
    track.style.background = '#ccc';
    thumb.style.transform  = 'translateX(0)';
  }
}

function dSubmitForm() {
  var ok    = true;
  var name  = document.getElementById('d-rider-name').value.trim();
  var phone = document.getElementById('d-rider-phone').value.trim();
  var nid   = document.getElementById('d-rider-nid').value.trim();

  if (!name) { dShowErr('dfield-name'); ok = false; }
  if (!/^01[0-9]{9}$/.test(phone)) { dShowErr('dfield-phone'); ok = false; }
  if (nid && nid.length !== 14) { dShowErr('dfield-nid'); ok = false; }
  if (!ok) return;

  var formData = new FormData();
  formData.append('name',       name);
  formData.append('phone',      phone);
  formData.append('national_id', nid);
  formData.append('address',    document.getElementById('d-rider-address').value.trim());
  formData.append('plate',      document.getElementById('d-rider-plate').value.trim());
  formData.append('vehicle_type', document.getElementById('d-vehicle-type').value);
  formData.append('salary_type',  document.getElementById('d-salary-type').value);
  formData.append('commission',   document.getElementById('d-commission-value').value || 0);
  formData.append('is_active',    document.getElementById('d-rider-active').checked ? 1 : 0);

  var nidFile     = document.getElementById('d-nid-upload').files[0];
  var licFile     = document.getElementById('d-license-upload').files[0];
  var photoFile   = document.getElementById('d-photo-upload').files[0];
  if (nidFile)   formData.append('nid_image',     nidFile);
  if (licFile)   formData.append('license_image', licFile);
  if (photoFile) formData.append('photo',         photoFile);

  /* TODO: ارسل formData لـ API
  fetch('/api/riders', { method:'POST', body: formData })
    .then(r => r.json())
    .then(data => { dResetForm(); switchDeliveryTab('list'); })
    .catch(err => console.error(err));
  */

  /* Placeholder feedback حتى تربط الـ API */
  alert('✅ تم الحفظ (placeholder) — اربط الـ fetch بـ API endpoint');
  dResetForm();
  switchDeliveryTab('list');
}

function dResetForm() {
  ['d-rider-name','d-rider-phone','d-rider-nid','d-rider-plate',
   'd-rider-address','d-commission-value'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.value = '';
  });
  ['d-vehicle-type','d-salary-type'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.value = '';
  });
  document.getElementById('d-commission-wrap').style.display = 'none';
  ['d-nid-prev','d-license-prev','d-photo-prev'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });
  ['d-nid-name','d-license-name','d-photo-name'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) { el.textContent = ''; el.style.display = 'none'; }
  });
  document.getElementById('d-rider-active').checked = true;
  dUpdateStatus(document.getElementById('d-rider-active'));
  ['dfield-name','dfield-phone','dfield-nid'].forEach(dClearErr);
  document.getElementById('rider-form-title').textContent = 'إضافة طيار جديد';
}

/* تحميل تلقائي لما يفتح الـ settings tab */
(function() {
  var origSwitch = window.switchSettingsTab;
  window.switchSettingsTab = function(tab) {
    if (typeof origSwitch === 'function') origSwitch(tab);
    if (tab === 'delivery') { switchDeliveryTab('list'); }
  };
})();
