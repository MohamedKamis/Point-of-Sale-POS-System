let allRiders = [];
let currentRider = null;

async function init() {
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('date-from').value = today;
  document.getElementById('date-to').value = today;

  try {
    const r = await fetch(`${API}/api/riders`);
    const d = await r.json();
    allRiders = d.riders || [];
    renderRiderOptions(allRiders);
  } catch(e) {
    useDemoData();
  }
}

function useDemoData() {
  allRiders = [
    { id: 1, name: 'محمد أحمد', phone: '01012345678', commission_value: 5, salary_type: 'commission', is_active: true },
    { id: 2, name: 'كريم سامي', phone: '01098765432', commission_value: 7, salary_type: 'commission', is_active: true },
    { id: 3, name: 'علي حسن', phone: '01155667788', commission_value: 0, salary_type: 'fixed', is_active: false },
  ];
  renderRiderOptions(allRiders);
  loadDemoOrders();
}

function renderRiderOptions(riders) {
  const sel = document.getElementById('rider-select');
  const current = sel.value;
  sel.innerHTML = '<option value="">— اختار رايدر —</option>';
  riders.forEach(r => {
    const opt = document.createElement('option');
    opt.value = r.id;
    opt.textContent = `${r.name} — ${r.phone}`;
    if (!r.is_active) opt.textContent += ' (غير نشط)';
    sel.appendChild(opt);
  });
  if (current) sel.value = current;
}

function filterRiders() {
  const q = document.getElementById('rider-search').value.trim().toLowerCase();
  if (!q) { renderRiderOptions(allRiders); return; }
  const filtered = allRiders.filter(r =>
    r.name.toLowerCase().includes(q) || r.phone.includes(q)
  );
  renderRiderOptions(filtered);
}

async function loadRiderData() {
  const riderId = document.getElementById('rider-select').value;
  if (!riderId) {
    document.getElementById('no-rider-msg').style.display = '';
    document.getElementById('stats-section').style.display = 'none';
    document.getElementById('tbl-wrap').style.display = 'none';
    document.getElementById('commission-row').style.display = 'none';
    document.getElementById('rider-name-row').style.display = 'none !important';
    return;
  }

  currentRider = allRiders.find(r => String(r.id) === String(riderId));
  if (!currentRider) return;

  const initials = currentRider.name.split(' ').map(w => w[0]).slice(0,2).join('');
  document.getElementById('rider-avatar').textContent = initials;
  document.getElementById('rider-fullname').textContent = currentRider.name;
  document.getElementById('rider-meta').textContent = `${currentRider.phone} | عمولة: ${currentRider.commission_value || 0} ج/أوردر`;
  document.getElementById('rider-name-row').style.cssText = 'display:flex!important;margin-bottom:1rem;';
  document.getElementById('no-rider-msg').style.display = 'none';

  const from = document.getElementById('date-from').value;
  const to = document.getElementById('date-to').value;

  try {
    const params = new URLSearchParams({ assignedTo: riderId });
    if (from) params.append('dateFrom', from);
    if (to) params.append('dateTo', to);
    const r = await fetch(`${API}/api/orders?${params}`);
    const d = await r.json();
    let orders = (d.orders || []).filter(o => {
      const oDate = (o.createdAt || o.createdat || '').split('T')[0];
      if (from && oDate < from) return false;
      if (to && oDate > to) return false;
      return String(o.assignedTo || o.assignedto) === String(riderId);
    });
    renderOrders(orders);
  } catch(e) {
    loadDemoOrders();
  }
}

function loadDemoOrders() {
  const today = new Date().toISOString().split('T')[0];
  const demoOrders = [
    { orderNumber: `${today}-001`, customer: { name: 'سارة محمد', address: 'المعادي' }, totalAmount: 185, deliveryFee: 15, paymentMethod: 'cash', status: 'delivered', assignedto: 1 },
    { orderNumber: `${today}-003`, customer: { name: 'أحمد رضا', address: 'مدينة نصر' }, totalAmount: 240, deliveryFee: 20, paymentMethod: 'card', status: 'delivered', assignedto: 1 },
    { orderNumber: `${today}-005`, customer: { name: 'منى علي', address: 'المهندسين' }, totalAmount: 310, deliveryFee: 25, paymentMethod: 'cash', status: 'delivered', assignedto: 1 },
    { orderNumber: `${today}-008`, customer: { name: 'خالد سامي', address: 'الدقي' }, totalAmount: 95, deliveryFee: 15, paymentMethod: 'cash', status: 'cancelled', assignedto: 1 },
    { orderNumber: `${today}-011`, customer: { name: 'نورا حسن', address: 'الزمالك' }, totalAmount: 420, deliveryFee: 30, paymentMethod: 'online', status: 'delivered', assignedto: 1 },
  ];
  renderOrders(demoOrders);
}

function renderOrders(orders) {
  const body = document.getElementById('orders-body');
  const delivered = orders.filter(o => o.status === 'delivered');

  document.getElementById('stats-section').style.display = '';
  document.getElementById('tbl-wrap').style.display = '';
  document.getElementById('commission-row').style.display = '';

  const totalOrders = orders.length;
  const totalDelivery = delivered.reduce((s, o) => s + parseFloat(o.deliveryFee || o.deliveryfee || 0), 0);
  const totalAmount = delivered.reduce((s, o) => s + parseFloat(o.totalAmount || o.totalamount || 0), 0);
  const cashTotal = delivered.filter(o => (o.paymentMethod || o.paymentmethod) === 'cash').reduce((s, o) => s + parseFloat(o.totalAmount || o.totalamount || 0), 0);
  const cardTotal = delivered.filter(o => ['card','online'].includes(o.paymentMethod || o.paymentmethod)).reduce((s, o) => s + parseFloat(o.totalAmount || o.totalamount || 0), 0);

  document.getElementById('s-orders').textContent = totalOrders;
  document.getElementById('s-delivery').textContent = totalDelivery.toFixed(2) + ' ج';
  document.getElementById('s-total').textContent = totalAmount.toFixed(2) + ' ج';
  document.getElementById('s-cash').textContent = cashTotal.toFixed(2) + ' ج';
  document.getElementById('s-card').textContent = cardTotal.toFixed(2) + ' ج';

  const commission = currentRider ? (parseFloat(currentRider.commission_value || 0) * delivered.length) : 0;
  document.getElementById('commission-total').textContent = commission.toFixed(2) + ' ج';

  if (!orders.length) {
    body.innerHTML = '<tr><td colspan="6" class="empty">لا توجد أوردرات في هذه الفترة</td></tr>';
    return;
  }

  body.innerHTML = orders.map(o => {
    const method = o.paymentMethod || o.paymentmethod || 'cash';
    const status = o.status || 'pending';
    const statusLabel = { delivered: 'تم التوصيل', cancelled: 'ملغي', pending: 'قيد الانتظار', preparing: 'جاري التحضير', ready: 'جاهز', confirmed: 'مؤكد' }[status] || status;
    const statusClass = { delivered: 'b-delivered', cancelled: 'b-cancelled', pending: 'b-pending' }[status] || 'b-pending';
    const methodLabel = { cash: 'كاش', card: 'كارت', online: 'أونلاين', gift: 'هدية' }[method] || method;
    const methodClass = method === 'cash' ? 'b-cash' : 'b-card';
    const addr = (o.customer?.address || '—').slice(0, 20);
    const custName = (o.customer?.name || '—').slice(0, 14);
    const fee = parseFloat(o.deliveryFee || o.deliveryfee || 0).toFixed(2);
    const amt = parseFloat(o.totalAmount || o.totalamount || 0).toFixed(2);
    return `<tr>
      <td style="font-weight:500;font-size:12px;">${o.orderNumber || o.ordernumber || '—'}</td>
      <td><span style="display:block;font-size:13px;">${custName}</span><span style="font-size:11px;color:var(--color-text-secondary);">${addr}</span></td>
      <td style="font-weight:500;">${amt} ج</td>
      <td>${fee} ج</td>
      <td><span class="badge ${methodClass}">${methodLabel}</span></td>
      <td><span class="badge ${statusClass}">${statusLabel}</span></td>
    </tr>`;
  }).join('');
}

init();