// ===== STATE =====
let currentDevice = null;
let currentDrawer = null;

// ===== DEVICE SETUP =====
async function initDevice() {
  const deviceKey = localStorage.getItem('km_device_key');

  if (!deviceKey) {
    showDeviceSetup();
    return;
  }

  try {
    const d = await api('/devices/identify', 'POST', { deviceKey });
    currentDevice = d.device;
    currentDrawer = d.drawer;
    updateDrawerUI();
  } catch (e) {
    // الجهاز مش مسجل
    showDeviceSetup();
  }
}

function showDeviceSetup() {
  // لو مش أدمن — اعرض رسالة
  if (currentUser?.role !== 'admin') {
    showToast('⚠️ الجهاز غير مسجل — تواصل مع المدير', 'error');
    return;
  }
  openModal('spanel-drawer-settings');
}

async function registerDevice() {
  const name     = document.getElementById('device-name').value.trim();
  const location = document.getElementById('device-location').value.trim();
  if (!name) { showToast('ادخل اسم الجهاز', 'error'); return; }

  try {
    const d = await api('/devices/register', 'POST', { name, location });
    // console.log(d);
    
    localStorage.setItem('km_device_key', d.device.deviceKey);
    currentDevice = d.device;
    closeModal('spanel-drawer-settings');
    showToast(`✅ تم تسجيل الجهاز: ${d.device.deviceKey}`, 'success');
    updateDrawerUI();
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ✅ enterDeviceKey — تحقق الأول وبعدين احفظ
async function enterDeviceKey() {
  const key = document.getElementById('existing-device-key').value.trim();
  if (!key) return;

  try {
    const d = await api('/devices/identify', 'POST', { deviceKey: key });
    
    if (d.success) {
      // ✅ احفظ الـ key مش الـ object
      localStorage.setItem('km_device_key',   key);
      localStorage.setItem('km_device_token', d.deviceToken);

      currentDevice = d.device;
      currentShift  = d.shift  || null;
      currentDrawer = d.drawer || null;

      updateDrawerUI();
      closeModal('spanel-drawer-settings');
      showToast(`✅ تم الربط بـ "${d.device.name}"`, 'success');
    }
  } catch (e) {
    showToast('❌ كود الجهاز غير صحيح', 'error');
    localStorage.removeItem('km_device_key');
    localStorage.removeItem('km_device_token');
  }
}



// ✅ initDevice — نفس المنطق
async function initDevice() {
  const deviceKey = localStorage.getItem('km_device_key');
  if (!deviceKey) { showDeviceSetup(); return; }

  try {
    const d = await api('/devices/identify', 'POST', { deviceKey });
    if (d.success) {
      currentDevice = d.device;
      currentDrawer = d.drawer;
      updateDrawerUI();
    } else {
      localStorage.removeItem('km_device_key'); // ✅ امسح لو مش valid
      showDeviceSetup();
    }
  } catch (e) {
    localStorage.removeItem('km_device_key'); // ✅ امسح لو error
    showDeviceSetup();
  }
}

// ===== DRAWER UI =====
async function updateDrawerUI() {

  const el = document.getElementById('drawer-indicator');
  if (!el) return;

  if (!currentDevice) {
    el.innerHTML = `
      <span style="font-size:12px; color:var(--danger);">⚠️ جهاز غير مسجل</span>
      <button class="btn btn-ghost btn-sm" onclick="showDeviceSetup()">تسجيل</button>`;
    return;
  }

  if (currentDrawer) {
    el.innerHTML = `
      <div style="font-size:11px; color:var(--text-muted);">
        🗄️ ${currentDevice.name}
      </div>
      <div style="font-size:12px; color:var(--success);">
        الدرج مفتوح — كاش: ${currentDrawer.summary.totalCash} ج
      </div>`;
  } else {
    el.innerHTML = `
      <div style="font-size:11px; color:var(--text-muted);">🗄️ ${currentDevice.name}</div>
      <div style="display:flex; align-items:center; gap:8px;">
        <span style="font-size:12px; color:var(--warning);">الدرج مغلق</span>
        <button class="btn btn-primary btn-sm" onclick="openDrawer()">فتح الدرج</button>
      </div>`;
  }
}

// ===== OPEN DRAWER =====
async function openDrawer() {
  if (!currentDevice) { showToast('الجهاز غير مسجل', 'error'); return; }
  const cash = prompt('رصيد فتح الدرج (جنيه):', '0');
  if (cash === null) return;

  try {
    const d = await api('/drawers/open', 'POST', {
      deviceId: currentDevice._id,
      openCash: parseFloat(cash) || 0,
    });
    currentDrawer = d.drawer;
    updateDrawerUI();
    showToast('✅ تم فتح الدراور', 'success');
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ===== RECORD TRANSACTION =====
async function recordDrawerTransaction(order) {
  if (!currentDevice || !currentDrawer) return;
  try {
    await api('/drawers/transaction', 'POST', {
      deviceId:      currentDevice._id,
      orderId:       order._id,
      orderNumber:   order.orderNumber,
      amount:        order.totalAmount,
      paymentMethod: order.paymentMethod,
    });
    // حدّث الـ UI
    currentDrawer.summary.totalCash += order.paymentMethod === 'cash' ? order.totalAmount : 0;
    updateDrawerUI();
  } catch (e) {
    console.error('خطأ في تسجيل العملية:', e);
  }
}

// ===== CHECK DRAWER BEFORE CASH PAYMENT =====
function assertDrawerOpen() {
  if (!currentDrawer) {
    showToast('⚠️ افتح الدرج أولاً', 'error');
    return false;
  }
  return true;
}
// ===== قراءة وعرض كل الأجهزة من /api/devices =====
async function loadAllDevices() {
  const listEl = document.getElementById('devices-list');
  const countEl = document.getElementById('devices-count');
  if (!listEl) return;
  
  listEl.innerHTML = `
    <div style="padding:40px 20px; text-align:center;">
      <div style="font-size:28px; margin-bottom:12px; color:var(--text-dim);">⏳</div>
      جاري تحميل الأجهزة...
    </div>
  `;
  
  try {
    const response = await api('/devices');
    const devices = response.devices || [];
    
    if (devices.length === 0) {
      listEl.innerHTML = `
        <div style="padding:50px 20px; text-align:center;">
          <div style="font-size:24px; margin-bottom:12px;">📭</div>
          لا توجد أجهزة مسجلة
        </div>
      `;
      if (countEl) countEl.textContent = '0 جهاز';
      return;
    }
    
    if (countEl) countEl.textContent = `${devices.length} جهاز`;
    
    // ✅ عرض الأجهزة مع الأزرار الجديدة
    listEl.innerHTML = devices.map(device => {
        const isActive = device.isActive === true;         // camelCase
        const isCurrent = currentDevice?.deviceKey === device.deviceKey; // ✅ صح

      return `
        <div class="device-item" data-id="${device.id}" data-key="${device.deviceKey}" 
             style="border:1px solid var(--border); border-radius:12px; padding:20px; 
             margin-bottom:16px; background:var(--surface); 
             ${isActive ? 'border-color:var(--success); box-shadow:0 4px 12px rgba(76,175,125,0.2)' : ''}">
          
          <!-- Header -->
          <div style="display:flex; align-items:center; gap:16px; margin-bottom:16px;">
            <div style="width:60px; height:60px; border-radius:16px; background:${
              isActive ? 'var(--success)' : 'var(--surface2)'
            }; color:white; display:flex; align-items:center; justify-content:center; 
              font-size:24px; font-weight:700;">
              💰
            </div>
            <div style="flex:1;">
              <h4 style="font-size:16px; font-weight:700; margin:0 0 4px 0; color:var(--text);">
                ${device.name}
              </h4>
              <p style="margin:0; font-size:13px; color:var(--text-muted);">
                📍 ${device.location || 'غير محدد'}
              </p>
            </div>
            ${isCurrent ? 
              '<span class="badge badge-gold" style="font-size:12px; padding:8px 12px;">هذا الجهاز</span>' : 
              ''
            }
          </div>
          
          <!-- تفاصيل -->
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:12px; margin-bottom:20px; font-size:13px;">
            <div>
              <span style="color:var(--text-muted);">كود الجهاز:</span><br>
              <code style="font-family:monospace; background:var(--surface2); padding:6px 10px; border-radius:6px; display:inline-block; font-size:12px;">
                ${device.deviceKey}
              </code>
            </div>
            <div>
              <span style="color:var(--text-muted);">الحالة:</span><br>
              <span class="badge ${isActive ? 'badge-success' : 'badge-warning'}" 
                style="font-size:12px; padding:8px 12px;">
                ${isActive ? '🟢 مفعّل' : '🔴 معطل'}
              </span>
            </div>
            <div>
              <span style="color:var(--text-muted);">آخر ظهور:</span><br>
              <span style="font-size:12px; color:var(--text-dim);">
                ${device.lastseenat ? new Date(device.lastseenat).toLocaleString('ar-EG') : 'لم يتصل'}
              </span>
            </div>
          </div>
          
          <!-- ✅ الأزرار الجديدة -->
          <div style="display:flex; gap:8px; padding-top:16px; border-top:1px solid var(--border);">
            
            <!-- زرار الربط -->
            ${!isActive ? 
              `<button class="btn btn-success" onclick="connectToDevice('${device.deviceKey}')" 
                style="flex:2; height:44px; font-size:13px;">
                🔗 ربط بالجهاز
              </button>` : 
              `<div class="badge badge-success" style="flex:2; height:44px; display:flex; align-items:center; justify-content:center; font-size:13px;">
                ✅ متصل
              </div>`
            }
            
            <!-- زرار التفعيل / التعطيل -->
            <button class="btn ${isActive ? 'btn-warning' : 'btn-success'}" 
              onclick="${isActive ? `deactivateDevice('${device.id}', '${device.name}')` : `activateDevice('${device.id}', '${device.name}')`}" 
              style="flex:1.5; height:44px; font-size:13px;">
              ${isActive ? '⚠️ تعطيل' : '⚡ تفعيل'}
            </button>
            
            <!-- زرار الحذف النهائي -->
            <button class="btn btn-danger" onclick="deleteDevice('${device.id}', '${device.name}')" 
              style="width:60px; height:44px; font-size:14px;" title="حذف نهائي">
              🗑️
            </button>
          </div>
        </div>
      `;
    }).join('');
    
  } catch (error) {
    listEl.innerHTML = `
      <div style="padding:40px; text-align:center; color:var(--error);">
        <div style="font-size:24px; margin-bottom:12px;">❌</div>
        خطأ في التحميل<br><small>${error.message}</small>
        <button class="btn btn-primary mt-3" onclick="loadAllDevices()">إعادة المحاولة</button>
      </div>
    `;
  }
}

// ===== ربط بالجهاز (محدث للتوافق مع الباك إند) =====
async function connectToDevice(deviceKey) {
  try {
    // الـ API الجديد للتعريف
    const response = await api('/devices/identify', 'POST', { deviceKey });
    
    if (response.success) {
      localStorage.setItem('km_device_key', deviceKey);
      currentDevice = response.device;
      showToast(`✅ تم الربط بـ "${response.device.name}"`, 'success');
      loadAllDevices(); // تحديث القائمة
      updateDrawerUI();
      if (document.getElementById('spanel-drawer-settings')) {
        closeModal('spanel-drawer-settings');
      }
    }
  } catch (e) {
    showToast(`❌ ${e.message}`, 'error');
  }
}

// ===== حذف جهاز (محدث للتوافق) =====
// حذف جهاز مع تأكيد أفضل
async function deleteDevice(deviceId) {
  const deviceName = document.querySelector(`[data-device-id="${deviceId}"] .device-name`)?.textContent || 'الجهاز';
  
  if (!confirm(`هل تريد تعطيل "${deviceName}" نهائياً؟\n\nالجهاز هيبقى غير متاح للاستخدام`)) {
    return;
  }
  
  try {
    const response = await api(`/devices/${deviceId}`, 'DELETE');
    
    if (response.success) {
      showToast(`✅ تم تعطيل "${deviceName}"`, 'success');
      loadAllDevices(); // إعادة تحميل القائمة
    } else {
      throw new Error(response.message || 'فشل في التعطيل');
    }
  } catch (e) {
    showToast(`❌ ${e.message}`, 'error');
  }
}

// تحميل تلقائي عند فتح الإعدادات
document.addEventListener('click', (e) => {
  if (e.target.matches('[onclick*="drawer-settings"], [onclick*="device-settings"]')) {
    setTimeout(loadAllDevices, 300);
  }
});
// ─── تفعيل جهاز ────────────────────────────────────────
async function activateDevice(deviceId, deviceName) {
  if (!confirm(`تفعيل "${deviceName}"؟`)) return;
  
  try {
    // استخدم نفس UPDATE endpoint
    await api(`/devices/${deviceId}`, 'PATCH', { isActive: true });
    showToast(`✅ تم تفعيل "${deviceName}"`, 'success');
    loadAllDevices();
  } catch (e) {
    showToast(`❌ ${e.message}`, 'error');
  }
}

// ─── تعطيل جهاز ────────────────────────────────────────
async function deactivateDevice(deviceId, deviceName) {
  if (!confirm(`تعطيل "${deviceName}"؟`)) return;
  
  try {
    await api(`/devices/${deviceId}`, 'PATCH', { isActive: false });
    showToast(`⚠️ تم تعطيل "${deviceName}"`, 'warning');
    loadAllDevices();
  } catch (e) {
    showToast(`❌ ${e.message}`, 'error');
  }
}

// ─── حذف نهائي ─────────────────────────────────────────
async function deleteDevice(deviceId, deviceName) {
  if (!confirm(`حذف "${deviceName}" نهائياً؟\n\nلا يمكن الاسترداد!`)) return;
  
  try {
    await api(`/devices/${deviceId}`, 'DELETE');
    showToast(`🗑️ تم حذف "${deviceName}"`, 'success');
    loadAllDevices();
  } catch (e) {
    showToast(`❌ ${e.message}`, 'error');
  }
}
// ─── قرات و التاجد من الدرج عند التشغيل  ─────────────────────────────────────────

// async function enterDeviceKey() {
//   const key = document.getElementById('existing-device-key').value.trim();
//   if (!key) { showToast('ادخل كود الجهاز', 'error'); return; }

//   try {
//     const d = await api('/devices/identify', 'POST', { deviceKey: key });
    
//     if (d.success) {
//       localStorage.setItem('km_device_key',   key);
//       localStorage.setItem('km_device_token', d.deviceToken);

//       currentDevice = d.device  || null;
//       currentShift  = d.shift   || null;
//       currentDrawer = d.drawer  || null;

//       await updateDrawerUI(); // ✅ await عشان تكمل بعدها
//       closeModal('spanel-drawer-settings');
//       showToast(`✅ تم الربط بـ "${d.device.name}"`, 'success');
//     }
//   } catch (e) {
//     showToast('❌ كود الجهاز غير صحيح', 'error');
//   }
// }

async function initDeviceAuto() {
  const key = localStorage.getItem('km_device_key');
  if (!key) return;

  try {
    const d = await api('/devices/identify', 'POST', { deviceKey: key });

    if (d.success) {
      localStorage.setItem('km_device_token', d.deviceToken);

      currentDevice = d.device  || null;
      currentShift  = d.shift   || null;
      currentDrawer = d.drawer  || null;

      await updateDrawerUI(); // ✅ await
    }
  } catch (e) {
    showToast('⚠️ تعذر الاتصال بالسيرفر', 'warning');
  }
}

// ✅ updateDrawerUI مصلحة
async function updateDrawerUI() {
  const el = document.getElementById('drawer-indicator');
  if (!el) return;

  if (!currentDevice) {
    el.innerHTML = `
      <span style="font-size:12px; color:var(--danger);">⚠️ جهاز غير مسجل</span>
      <button class="btn btn-ghost btn-sm" onclick="showDeviceSetup()">تسجيل</button>`;
    return;
  }

  if (currentDrawer) {
    const totalCash = currentDrawer.summary?.totalCash ?? 0; // ✅ مش بيكسر لو null
    el.innerHTML = `
      <div style="font-size:11px; color:var(--text-muted);">
        🗄️ ${currentDevice.name}
      </div>
      <div style="font-size:12px; color:var(--success);">
        الدرج مفتوح — كاش: ${totalCash} ج
      </div>`;
  } else {
    el.innerHTML = `
      <div style="font-size:11px; color:var(--text-muted);">🗄️ ${currentDevice.name}</div>
      <div style="display:flex; align-items:center; gap:8px;">
        <span style="font-size:12px; color:var(--warning);">الدرج مغلق</span>
        <button class="btn btn-primary btn-sm" onclick="openDrawer()">فتح الدرج</button>
      </div>`;
  }
}
initDeviceAuto()