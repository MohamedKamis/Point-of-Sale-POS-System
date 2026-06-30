// ===== LOAD CUSTOMERS =====
async function loadCustomers() {
  const search  = document.getElementById('customer-search')?.value || '';
  const blocked = document.getElementById('filter-blocked')?.value  || '';

  try {
    let q = '?';
    if (search)  q += `search=${encodeURIComponent(search)}&`;
    if (blocked) q += `blocked=${blocked}&`;

    const d = await api('/customers' + q);
    const tbody = document.getElementById('customers-body');

    if (!d.customers.length) {
      tbody.innerHTML = `<tr><td colspan="6">
        <div class="empty-state"><div class="icon">👥</div><p>لا يوجد عملاء</p></div>
      </td></tr>`;
      return;
    }

    tbody.innerHTML = d.customers.map(c => `
      <tr>
        <td><strong>${c.name}</strong></td>
        <td dir="ltr" style="color:var(--text-muted)">${c.phone}</td>
        <td>${c.totalOrders}</td>
        <td><strong>${c.totalSpent.toLocaleString('ar-EG')} ج</strong></td>
        <td>
          <span class="badge ${c.isBlocked ? 'badge-cancelled' : 'badge-delivered'}">
            ${c.isBlocked ? 'محظور' : 'نشط'}
          </span>
        </td>
        <td>
          <div style="display:flex; gap:6px;">
            <button class="btn btn-ghost btn-sm" onclick="viewCustomer('${c._id}')">
              عرض
            </button>
            ${currentUser.role === 'admin' ? `
              <button class="btn btn-${c.isBlocked ? 'success' : 'danger'} btn-sm"
                onclick="toggleBlock('${c._id}', this)">
                ${c.isBlocked ? 'رفع الحظر' : 'حظر'}
              </button>
              <button class="btn btn-danger btn-sm"
                onclick="deleteCustomer('${c._id}')">
                حذف
              </button>` : ''}
          </div>
        </td>
      </tr>`).join('');
  } catch (err) {
    showToast('خطأ في تحميل العملاء', 'error');
  }
}

// ===== VIEW CUSTOMER DETAILS =====
async function viewCustomer(id) {
  try {
    const d = await api('/customers/' + id);
    const c = d.customer;
    const orders = d.recentOrders;

    // افتح modal أو اعرض في drawer — هنا بنعمل alert مؤقت
    // تقدر تستبدله بـ modal لو عندك واحد جاهز
    const info = [
      `👤 الاسم: ${c.name}`,
      `📞 التليفون: ${c.phone}`,
      `🛒 إجمالي الطلبات: ${c.totalOrders}`,
      `💰 إجمالي الإنفاق: ${c.totalSpent.toLocaleString('ar-EG')} ج`,
      `📍 العناوين: ${c.addresses?.join(' | ') || 'لا يوجد'}`,
      `📝 ملاحظات: ${c.notes || 'لا يوجد'}`,
      `آخر ${orders.length} طلب: ${orders.map(o => o.orderNumber).join(', ') || 'لا يوجد'}`,
    ].join('\n');

    alert(info); // استبدلها بـ modal لو محتاج
  } catch (err) {
    showToast('خطأ في تحميل بيانات العميل', 'error');
  }
}

// ===== TOGGLE BLOCK =====
async function toggleBlock(id, btnEl) {
  try {
    const d = await api('/customers/' + id + '/block', 'PUT');
    showToast(d.message, 'success');
    loadCustomers();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ===== DELETE CUSTOMER =====
async function deleteCustomer(id) {
  if (!confirm('هل تريد حذف هذا العميل نهائياً؟')) return;
  try {
    await api('/customers/' + id, 'DELETE');
    showToast('تم حذف العميل', 'success');
    loadCustomers();
  } catch (err) {
    showToast(err.message, 'error');
  }
}



// ===================== module-customers
