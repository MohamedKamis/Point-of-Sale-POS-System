const PERM_KEYS = [
  'canCreateOrder', 'canEditOrder', 'canPrintOrder',
  'canCreateDineIn', 'canCreateDelivery', 'canCreateKitchen',
  'canAddProduct', 'canEditProduct',
  'canCancelOrder', 'canAccessSettings', 'canChangeOrderStatus',
  'canAddUsers', 'openDoor', 'startWorkCash', 'endWorkCash',
  'printedCopyReceipt', 'showReports', 'showCustomers'
];

// ─── قراءة الصلاحيات من الـ checkboxes ───────────────────
function getPermissionsFromForm() {
  const perms = {};
  PERM_KEYS.forEach(k => {
    perms[k] = document.getElementById('perm-' + k).checked;
  });
  return perms;
}

// ─── كتابة الصلاحيات في الـ checkboxes ───────────────────
function setPermissionsToForm(permissions = {}) {
  PERM_KEYS.forEach(k => {
    const el = document.getElementById('perm-' + k);
    if (el) el.checked = !!permissions[k];
  });
}

// ─── تحميل المستخدمين ────────────────────────────────────
async function loadUsers() {
  try {
    const d = await api('/auth/users');
    const tbody = document.getElementById('users-body');
 tbody.innerHTML = d.users.map(u => `
  <tr>
    <td><strong>${u.name}</strong></td>
    <td><span class="badge badge-${u.role}">${roleLabel(u.role)}</span></td>
    <td>
      <div style="display:flex;flex-wrap:wrap;gap:4px;max-width:200px;">
        ${Object.entries(u.permissions||{}).filter(([k,v])=>v).map(([k])=>`
          <span style="font-size:10px;padding:2px 6px;border-radius:10px;
            background:var(--surface2);color:var(--text-muted);">${permLabel(k)}</span>
        `).join('')}
      </div>
    </td>
    <td><span class="badge ${u.isActive ? 'badge-delivered' : 'badge-cancelled'}">
      ${u.isActive ? 'نشط' : 'معطل'}
    </span></td>
    <td>
      <button class="btn btn-ghost btn-sm" onclick='openEditUser(${JSON.stringify(u)})'>تعديل</button>
      <button class="btn btn-${u.isActive ? 'danger' : 'success'} btn-sm"
        onclick="toggleUser('${u._id}', ${!u.isActive})">
        ${u.isActive ? 'تعطيل' : 'تفعيل'}
      </button>
    </td>
  </tr>`).join('');
  } catch (e) {}
}

function roleLabel(role) {
  return { admin: 'أدمن', cashier: 'كاشير', waiter: 'نادل', kitchen: 'مطبخ', delivery: 'توصيل' }[role] || role;
}
function permLabel(key) {
  const map = {
    canCreateOrder:'إنشاء أوردر', canEditOrder:'تعديل', canPrintOrder:'طباعة',
    canCancelOrder:'إلغاء', canChangeOrderStatus:'تغيير حالة',
    canCreateDineIn:'صالة', canCreateDelivery:'توصيل', canCreateKitchen:'مطبخ',
    canAddProduct:'إضافة منتج', canEditProduct:'تعديل منتج',
    canAddUsers:'إضافة مستخدم', canAccessSettings:'الإعدادات',
    openDoor:'فتح باب', startWorkCash:'بداية عمل', endWorkCash:'نهاية عمل',
    printedCopyReceipt:'نسخة إيصال', showReports:'التقارير', showCustomers:'العملاء',
  };
  return map[key] || key;
}

// ─── فتح modal إضافة ─────────────────────────────────────
function openAddUser() {
  document.getElementById('modal-user').dataset.editId = '';
  ['user-name','user-code','user-phone'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('user-role').value = 'cashier';
  setPermissionsToForm({});
  openModal('modal-user');
}

// ─── فتح modal تعديل ─────────────────────────────────────
function openEditUser(u) {
  document.getElementById('modal-user').dataset.editId = u._id;
  document.getElementById('user-name').value  = u.name  || '';
  document.getElementById('user-code').value  = '';        // فارغ دايمًا للأمان
  document.getElementById('user-phone').value = u.phone || '';
  document.getElementById('user-role').value  = u.role  || 'cashier';
  setPermissionsToForm(u.permissions || {});
  openModal('modal-user');
}

// ─── حفظ (إضافة أو تعديل) ────────────────────────────────
async function saveUser() {
  const editId     = document.getElementById('modal-user').dataset.editId;
  const code       = document.getElementById('user-code').value.trim();
  const permissions = getPermissionsFromForm();

  const body = {
    name:  document.getElementById('user-name').value.trim(),
    role:  document.getElementById('user-role').value,
    phone: document.getElementById('user-phone').value.trim(),
    permissions,
  };

  // لو في كود — تحقق منه وضيفه
  if (code) {
    if (!/^\d{8}$/.test(code)) { showToast('الكود يجب أن يكون 8 أرقام بالضبط', 'error'); return; }
    body.code = code;
  } else if (!editId) {
    // إضافة جديدة لازم يكون فيه كود
    showToast('الكود مطلوب', 'error'); return;
  }

  try {
    if (editId) {
      await api('/auth/users/' + editId, 'PUT', body);
      showToast('تم تحديث المستخدم', 'success');
    } else {
      await api('/auth/register', 'POST', body);
      showToast('تم إنشاء المستخدم', 'success');
    }
    closeModal('modal-user');
    loadUsers();
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ─── تفعيل / تعطيل ───────────────────────────────────────
async function toggleUser(id, val) {
  try {
    await api('/auth/users/' + id, 'PUT', { isActive: val });
    showToast('تم التحديث', 'success');
    loadUsers();
  } catch (e) {
    showToast(e.message, 'error');
  }
}