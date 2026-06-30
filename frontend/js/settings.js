// ===== SETTINGS TABS =====
// ===== SETTINGS TABS (محدّث كامل) =====
function switchSettingsTab(tab) {
  // إخفاء كل الـ panels
  ['cats', 'printers', 'drawer', 'delivery','drawer-settings','zone'].forEach(t => {
    document.getElementById(`spanel-${t}`).style.display = 'none';
    document.getElementById(`stab-${t}`).classList.remove('active');
  });

  // إظهار الـ panel النشط
  document.getElementById(`spanel-${tab}`).style.display = 'block';
  document.getElementById(`stab-${tab}`).classList.add('active');

  // تحميل البيانات
  if (tab === 'cats')     loadCategories();
  if (tab === 'printers') loadPrinters();
  if (tab === 'drawer')   loadDrawerSettings();
  if (tab === 'drawer-settings') ;
  if (tab === 'delivery')loadRiders();
  if (tab === 'zone') initZones();

}

// ─────────────── DRAWER SETTINGS (الدرج 💰) ───────────────
async function loadDrawerSettings() {
  try {
    const tbody = document.getElementById('drawer-settings-body');
    tbody.innerHTML = `
      <tr>
        <td><strong>رصيد افتتاح الوردية</strong></td>
        <td><input type="number" id="drawer-open-cash" step="0.01" value="500.00" style="width:120px; text-align:right;"></td>
        <td><span class="badge badge-delivered">افتراضي</span></td>
        <td>الرصيد الأولي لكل وردية</td>
      </tr>
      <tr>
        <td><strong>IP الطابعة</strong></td>
        <td><input type="text" id="drawer-printer-ip" value="192.168.1.100" style="width:140px; direction:ltr;"></td>
        <td class="status-ip"></td>
        <td>لفتح الدرج تلقائياً</td>
      </tr>
      <tr>
        <td><strong>أمر فتح الدرج</strong></td>
        <td><input type="text" id="drawer-command" value="ESC p 0 25 250" readonly style="font-family:monospace; width:140px;"></td>
        <td><span class="badge badge-delivered">قياسي</span></td>
        <td>ESC/POS command</td>
      </tr>
      <tr>
        <td><strong>فتح تلقائي</strong></td>
        <td>
          <label class="switch">
            <input type="checkbox" id="drawer-auto-open" checked>
            <span class="slider"></span>
          </label>
        </td>
        <td id="drawer-auto-status"><span class="badge badge-delivered">مفعّل</span></td>
        <td>عند الدفع النقدي</td>
      </tr>
      <tr>
        <td><strong>حد أقصى الدرج</strong></td>
        <td><input type="number" id="drawer-max-limit" value="5000" step="100" style="width:120px; text-align:right;"></td>
        <td><span class="badge badge-warning">تحذير</span></td>
        <td>رصيد أكتر = تنبيه</td>
      </tr>
    `;
    
    // Status updates
    updateDrawerIPStatus();
    document.getElementById('drawer-auto-open').addEventListener('change', updateDrawerAutoStatus);
  } catch (e) { 
    showToast('فشل تحميل إعدادات الدرج', 'error'); 
  }
}

function updateDrawerIPStatus() {
  const ip = document.getElementById('drawer-printer-ip').value;
  const statusCell = document.querySelector('.status-ip');
  const isValid = /^(\d{1,3}\.){3}\d{1,3}$/.test(ip);
  
  statusCell.innerHTML = `
    <span class="badge ${isValid ? 'badge-delivered' : 'badge-warning'}">
      ${isValid ? 'صحيح' : 'غير صحيح'}
    </span>
  `;
}

function updateDrawerAutoStatus() {
  const checkbox = document.getElementById('drawer-auto-open');
  const statusCell = document.getElementById('drawer-auto-status');
  const status = checkbox.checked ? 'مفعّل' : 'معطل';
  const badgeClass = checkbox.checked ? 'badge-delivered' : 'badge-cancelled';
  
  statusCell.innerHTML = `<span class="badge ${badgeClass}">${status}</span>`;
}

async function saveDrawerSettings() {
  try {
    const settings = {
      drawerOpenCash: parseFloat(document.getElementById('drawer-open-cash').value) || 0,
      drawerPrinterIP: document.getElementById('drawer-printer-ip').value.trim(),
      drawerCommand: document.getElementById('drawer-command').value.trim(),
      drawerAutoOpen: document.getElementById('drawer-auto-open').checked,
      drawerMaxLimit: parseFloat(document.getElementById('drawer-max-limit').value) || 5000
    };
    
    await api('/settings/drawer', 'POST', settings);
    showToast('✅ تم حفظ إعدادات الدرج', 'success');
  } catch (e) { 
    showToast(e.message, 'error'); 
  }
}

async function testDrawer() {
  try {
    await api('/shifts/open-drawer', 'POST');
    showToast('🗄️ تم فتح الدرج (اختبار)', 'success');
  } catch (e) { 
    showToast('فشل الاختبار', 'error'); 
  }
}

// ─────────────── DELIVERY SETTINGS ───────────────
// ─────────────── DELIVERY SETTINGS ─────────────── (كامل)
// async function loadDeliverySettings() {
//   try {
//     const tbody = document.getElementById('delivery-settings-body');
//     tbody.innerHTML = `
//       <tr>
//         <td><strong>رسوم الدليفري الأساسية</strong></td>
//         <td><input type="number" id="delivery-fee" step="0.5" value="5.00" style="width:120px; text-align:right;"></td>
//         <td><span class="badge badge-delivered">افتراضي</span></td>
//         <td>لكل طلب دليفري</td>
//       </tr>
//       <tr>
//         <td><strong>الحد الأدنى للطلب</strong></td>
//         <td><input type="number" id="delivery-min" step="0.5" value="20.00" style="width:120px; text-align:right;"></td>
//         <td><span class="badge badge-warning">إجباري</span></td>
//         <td>الطلب أقل = رفض تلقائي</td>
//       </tr>
//       <tr>
//         <td><strong>وقت التحضير</strong></td>
//         <td><input type="number" id="delivery-prep-time" value="45" style="width:80px;"></td>
//         <td><span class="badge badge-info">دقائق</span></td>
//         <td>الوقت المتوقع للعميل</td>
//       </tr>
//       <tr>
//         <td><strong>المناطق والرسوم</strong></td>
//         <td>
//           <textarea id="delivery-areas" rows="3" style="width:200px; font-family:monospace;"
//                     placeholder="وسط البلد - 5 جنيه
// الزيتون - 10 جنيه
// مدينة نصر - 15 جنيه">وسط البلد - 5 جنيه&#10;الزيتون - 10 جنيه&#10;مدينة نصر - 15 جنيه</textarea>
//         </td>
//         <td><span class="badge badge-secondary">اختياري</span></td>
//         <td>كل سطر = منطقة ورسم</td>
//       </tr>
//       <tr>
//         <td><strong>رسائل تلقائية</strong></td>
//         <td>
//           <label class="switch">
//             <input type="checkbox" id="delivery-auto-messages" checked>
//             <span class="slider"></span>
//           </label>
//         </td>
//         <td id="delivery-msg-status"><span class="badge badge-delivered">مفعّل</span></td>
//         <td>رسائل تأكيد للعميل</td>
//       </tr>
//       <tr>
//         <td><strong>الحد الأقصى للطلب</strong></td>
//         <td><input type="number" id="delivery-max" value="500" step="50" style="width:120px; text-align:right;"></td>
//         <td><span class="badge badge-warning">اختياري</span></td>
//         <td>للطلبات الكبيرة</td>
//       </tr>
//     `;
    
//     // Event listeners
//     document.getElementById('delivery-auto-messages').addEventListener('change', updateDeliveryMsgStatus);
//   } catch (e) { 
//     showToast('فشل تحميل إعدادات الدليفري', 'error'); 
//   }
// }

function updateDeliveryMsgStatus() {
  const checkbox = document.getElementById('delivery-auto-messages');
  const statusCell = document.getElementById('delivery-msg-status');
  const status = checkbox.checked ? 'مفعّل' : 'معطل';
  const badgeClass = checkbox.checked ? 'badge-delivered' : 'badge-cancelled';
  
  statusCell.innerHTML = `<span class="badge ${badgeClass}">${status}</span>`;
}

async function saveDeliverySettings() {
  try {
    const settings = {
      deliveryFee: parseFloat(document.getElementById('delivery-fee').value) || 0,
      deliveryMin: parseFloat(document.getElementById('delivery-min').value) || 0,
      deliveryPrepTime: parseInt(document.getElementById('delivery-prep-time').value) || 45,
      deliveryAreas: document.getElementById('delivery-areas').value.trim(),
      deliveryAutoMessages: document.getElementById('delivery-auto-messages').checked,
      deliveryMax: parseFloat(document.getElementById('delivery-max').value) || 500
    };
    
    await api('/settings/delivery', 'POST', settings);
    showToast('✅ تم حفظ إعدادات الدليفري', 'success');
  } catch (e) { 
    showToast(e.message, 'error'); 
  }
}
// الدرج
async function loadDrawerSettings() {
  const tbody = document.getElementById('drawer-settings-body');
  tbody.innerHTML = `
    <tr><td><strong>رصيد افتتاح الوردية</strong></td><td><input type="number" id="drawer-open-cash" step="0.01" value="500.00" style="width:120px; text-align:right;"></td><td><span class="badge badge-delivered">افتراضي</span></td><td>الرصيد الأولي لكل وردية</td></tr>
    <tr><td><strong>IP الطابعة</strong></td><td><input type="text" id="drawer-printer-ip" value="192.168.1.100" style="width:140px; direction:ltr;" onchange="updateDrawerIPStatus()"></td><td class="status-ip"><span class="badge badge-delivered">صحيح</span></td><td>لفتح الدرج تلقائياً</td></tr>
    <tr><td><strong>أمر فتح الدرج</strong></td><td><input type="text" id="drawer-command" value="ESC p 0 25 250" readonly style="font-family:monospace; width:140px;"></td><td><span class="badge badge-delivered">قياسي</span></td><td>ESC/POS command</td></tr>
    <tr><td><strong>فتح تلقائي</strong></td><td><label class="switch"><input type="checkbox" id="drawer-auto-open" checked><span class="slider"></span></label></td><td id="drawer-auto-status"><span class="badge badge-delivered">مفعّل</span></td><td>عند الدفع النقدي</td></tr>
    <tr><td><strong>حد أقصى الدرج</strong></td><td><input type="number" id="drawer-max-limit" value="5000" step="100" style="width:120px; text-align:right;"></td><td><span class="badge badge-warning">تحذير</span></td><td>رصيد أكتر = تنبيه</td></tr>
  `;
  
  document.getElementById('drawer-auto-open').onchange = updateDrawerAutoStatus;
  updateDrawerIPStatus();
}

function updateDrawerIPStatus() {
  const ip = document.getElementById('drawer-printer-ip').value;
  const cell = document.querySelector('.status-ip');
  const valid = /^(\d{1,3}\.){3}\d{1,3}$/.test(ip);
  cell.innerHTML = `<span class="badge ${valid ? 'badge-delivered' : 'badge-warning'}">${valid ? 'صحيح' : 'غير صحيح'}</span>`;
}

function updateDrawerAutoStatus() {
  const chk = document.getElementById('drawer-auto-open');
  const cell = document.getElementById('drawer-auto-status');
  const status = chk.checked ? 'مفعّل' : 'معطل';
  cell.innerHTML = `<span class="badge ${chk.checked ? 'badge-delivered' : 'badge-cancelled'}">${status}</span>`;
}

// الدليفري
// async function loadDeliverySettings() {
//   const tbody = document.getElementById('delivery-settings-body');
//   tbody.innerHTML = `
//     <tr><td><strong>رسوم الدليفري</strong></td><td><input type="number" id="delivery-fee" step="0.5" value="5.00" style="width:120px; text-align:right;"></td><td><span class="badge badge-delivered">افتراضي</span></td><td>لكل طلب</td></tr>
//     <tr><td><strong>الحد الأدنى</strong></td><td><input type="number" id="delivery-min" step="0.5" value="20.00" style="width:120px; text-align:right;"></td><td><span class="badge badge-warning">إجباري</span></td><td>أقل = رفض</td></tr>
//     <tr><td><strong>وقت التحضير</strong></td><td><input type="number" id="delivery-prep-time" value="45" style="width:80px;"></td><td><span class="badge badge-info">دقائق</span></td><td>للعميل</td></tr>
//     <tr><td><strong>المناطق</strong></td><td><textarea id="delivery-areas" rows="3" style="width:200px; font-family:monospace;">وسط البلد - 5 جنيه&#10;الزيتون - 10 جنيه</textarea></td><td><span class="badge badge-secondary">اختياري</span></td><td>سطر = منطقة</td></tr>
//     <tr><td><strong>رسائل تلقائية</strong></td><td><label class="switch"><input type="checkbox" id="delivery-auto-msg" checked><span class="slider"></span></label></td><td id="delivery-msg-status"><span class="badge badge-delivered">مفعّل</span></td><td>تأكيد للعميل</td></tr>
//   `;
  
//   document.getElementById('delivery-auto-msg').onchange = function() {
//     const chk = this;
//     document.getElementById('delivery-msg-status').innerHTML = 
//       `<span class="badge ${chk.checked ? 'badge-delivered' : 'badge-cancelled'}">${chk.checked ? 'مفعّل' : 'معطل'}</span>`;
//   };
// }
// ─────────────── CATEGORIES ───────────────

async function loadCategories() {
  try {
    const { categories } = await api('/categories');
    const tbody = document.getElementById('categories-body');
    if (!categories.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-state"><p>لا توجد فئات بعد</p></td></tr>`;
      return;
    }
    tbody.innerHTML = categories.map(c => `
      <tr>
        <td style="font-size:22px; text-align:center;">${c.icon}</td>
        <td><strong>${c.name}</strong></td>
        <td style="color:var(--text-muted);">${c.sortOrder}</td>
        <td>
          <span class="badge ${c.isActive ? 'badge-delivered' : 'badge-cancelled'}">
            ${c.isActive ? 'نشطة' : 'مخفية'}
          </span>
        </td>
        <td>
          <button class="btn btn-ghost btn-sm"
            onclick='openEditCategory(${JSON.stringify(c)})'>تعديل</button>
          <button class="btn btn-danger btn-sm"
            onclick="toggleCategory('${c._id}', ${!c.isActive})">
            ${c.isActive ? 'إخفاء' : 'إظهار'}
          </button>
        </td>
      </tr>`).join('');
  } catch (e) { showToast('فشل تحميل الفئات', 'error'); }
}

function openAddCategory() {
  document.getElementById('modal-cat-title').textContent = 'فئة جديدة';
  document.getElementById('cat-id').value    = '';
  document.getElementById('cat-name').value  = '';
  document.getElementById('cat-icon').value  = '🍽️';
  document.getElementById('cat-sort').value  = '0';
  openModal('modal-category');
}

function openEditCategory(cat) {
  document.getElementById('modal-cat-title').textContent = 'تعديل الفئة';
  document.getElementById('cat-id').value    = cat._id;
  document.getElementById('cat-name').value  = cat.name;
  document.getElementById('cat-icon').value  = cat.icon;
  document.getElementById('cat-sort').value  = cat.sortOrder;
  openModal('modal-category');
}

async function saveCategory() {
  const id   = document.getElementById('cat-id').value;
  const body = {
    name:      document.getElementById('cat-name').value.trim(),
    icon:      document.getElementById('cat-icon').value.trim() || '🍽️',
    sortOrder: Number(document.getElementById('cat-sort').value) || 0,
  };
  if (!body.name) { showToast('اسم الفئة مطلوب', 'error'); return; }
  try {
    if (id) {
      await api('/categories/' + id, 'PUT', body);
      showToast('تم تحديث الفئة', 'success');
    } else {
      await api('/categories', 'POST', body);
      showToast('تم إضافة الفئة', 'success');
    }
    closeModal('modal-category');
    loadCategories();
  } catch (e) { showToast(e.message, 'error'); }
}

async function toggleCategory(id, val) {
  try {
    await api('/categories/' + id, 'PUT', { isActive: val });
    showToast('تم التحديث', 'success');
    loadCategories();
  } catch (e) { showToast(e.message, 'error'); }
}

// ─────────────── PRINTERS ───────────────

async function loadPrinters() {
  try {
    const { printers } = await api('/printers');
    const tbody = document.getElementById('printers-body');
    if (!printers.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-state"><p>لا توجد طابعات بعد</p></td></tr>`;
      return;
    }
    const typeLabels = { kitchen:'🍳 مطبخ', cashier:'💰 كاشير', bar:'🍹 بار', other:'📄 أخرى' };
    tbody.innerHTML = printers.map(p => `
      <tr>
        <td><strong>${p.name}</strong></td>
        <td>${typeLabels[p.type] || p.type}</td>
        <td dir="ltr" style="color:var(--text-muted); font-size:12px;">${p.ipAddress || '—'}</td>
        <td>${p.isDefault ? '<span class="badge badge-delivered">✓ افتراضية</span>' : '—'}</td>
        <td>
          <span class="badge ${p.isActive ? 'badge-delivered' : 'badge-cancelled'}">
            ${p.isActive ? 'نشطة' : 'معطلة'}
          </span>
        </td>
        <td>
          <button class="btn btn-ghost btn-sm"
            onclick='openEditPrinter(${JSON.stringify(p)})'>تعديل</button>
          <button class="btn btn-danger btn-sm"
            onclick="togglePrinter('${p._id}', ${!p.isActive})">
            ${p.isActive ? 'تعطيل' : 'تفعيل'}
          </button>
        </td>
      </tr>`).join('');
  } catch (e) { showToast('فشل تحميل الطابعات', 'error'); }
}

function openAddPrinter() {
  document.getElementById('modal-printer-title').textContent = 'طابعة جديدة';
  document.getElementById('printer-id').value      = '';
  document.getElementById('printer-name').value    = '';
  document.getElementById('printer-ip').value      = '';
  document.getElementById('printer-type').value    = 'kitchen';
  document.getElementById('printer-default').checked = false;
  openModal('modal-printer');
}

function openEditPrinter(p) {
  document.getElementById('modal-printer-title').textContent = 'تعديل الطابعة';
  document.getElementById('printer-id').value      = p._id;
  document.getElementById('printer-name').value    = p.name;
  document.getElementById('printer-ip').value      = p.ipAddress || '';
  document.getElementById('printer-type').value    = p.type;
  document.getElementById('printer-default').checked = p.isDefault;
  openModal('modal-printer');
}

async function savePrinter() {
  const id   = document.getElementById('printer-id').value;
  const body = {
    name:      document.getElementById('printer-name').value.trim(),
    ipAddress: document.getElementById('printer-ip').value.trim(),
    type:      document.getElementById('printer-type').value,
    isDefault: document.getElementById('printer-default').checked,
  };
  if (!body.name) { showToast('اسم الطابعة مطلوب', 'error'); return; }
  try {
    if (id) {
      await api('/printers/' + id, 'PUT', body);
      showToast('تم تحديث الطابعة', 'success');
    } else {
      await api('/printers', 'POST', body);
      showToast('تم إضافة الطابعة', 'success');
    }
    closeModal('modal-printer');
    loadPrinters();
  } catch (e) { showToast(e.message, 'error'); }
}

async function togglePrinter(id, val) {
  try {
    await api('/printers/' + id, 'PUT', { isActive: val });
    showToast('تم التحديث', 'success');
    loadPrinters();
  } catch (e) { showToast(e.message, 'error'); }
}
