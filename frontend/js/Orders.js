// ===== STATE =====
console.log('Start order script....');

// let orderItems     = [];
let orderType      = 'delivery';
let currentItemIdx = null;
let currentCat     = 'all';
let payMethod      = 'cash';
let lastSavedOrder = null;

const DEFAULT_EXTRAS = [
  { id: 'ketchup',       name: 'ظرف كتشب',       price: 5  },
  { id: 'mayo',          name: 'ظرف مايونيز',     price: 5  },
  { id: 'hot_sauce',     name: 'صوص حار إضافي',   price: 5  },
  { id: 'no_pickle',     name: 'بدون مخلل',       price: 0  },
  { id: 'extra_cheese',  name: 'جبنة إضافية',     price: 10 },
  { id: 'toum',          name: 'توميه',            price: 5  },
  { id: 'extra_sauce',   name: 'صوص إضافي',       price: 5  },
  { id: 'no_onion',      name: 'بدون بصل',        price: 0  },
];

// ===== SCREENS =====
function showOrderTypeScreen() {
  document.getElementById('order-type-screen').style.display   = 'block';
  document.getElementById('order-build-screen').style.display  = 'none';
  // document.getElementById('orders-table-screen').style.display = 'none';
}

function showOrdersTable() {
  document.getElementById('order-type-screen').style.display   = 'none';
  document.getElementById('order-build-screen').style.display  = 'none';
  document.getElementById('orders-table-screen').style.display = 'block';
  loadOrdersTable();
}

function backToTypeScreen() {
  if (orderItems.length) {
    if (!confirm('هتخسر الأوردر الحالي، تكمل؟')) return;
  }
  showOrderTypeScreen();
}

// ===== SELECT TYPE =====
async function selectTypeAndProceed(type) {
  orderType      = type;
  orderItems     = [];
  currentItemIdx = null;
  currentCat     = 'all';
  lastSavedOrder = null;
  await loadOrderCategoryTabs();
  
  // reset fields
  ['ord-name','ord-phone','ord-address','ord-table','ord-notes'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  document.getElementById('ord-fee').value = '15';
  document.getElementById('menu-search-order').value = '';

  // badge
  const labels = { delivery: '🚗 توصيل', pickup: '🥡 خارجي', 'dine-in': '🍽️ صالة' };
  const classes = { delivery: 'badge-delivery', pickup: 'badge-pickup', 'dine-in': 'badge-dine-in' };
  const badge = document.getElementById('current-type-badge');
  badge.textContent = labels[type];
  badge.className   = 'badge ' + classes[type];

  // ✅ إخفاء/إظهار الأزرار حسب النوع
  const btnPay = document.getElementById('btn-pay');
  const btnPrint = document.getElementById('btn-print');
  const btnKitchen = document.getElementById('btn-kitchen');
  const btnConfirmSave = document.getElementById('btn-confirm-save');
  const btnDeliveryOrders = document.getElementById('btn-delivery-orders');
  const btnPickupOrders = document.getElementById('btn-pickup-orders');
  const btnFrezzOrders = document.getElementById('btn-frezz-orders');

  // إخفاء كل الأزرار أولاً
  [btnPay, btnPrint, btnKitchen, btnConfirmSave, btnDeliveryOrders, btnPickupOrders, btnFrezzOrders].forEach(btn => {
    if (btn) btn.style.display = 'none';
  });
  // إظهار الأزرار المناسبة
  switch(type) {
    case 'delivery':
      if (btnFrezzOrders) btnFrezzOrders.style.display = 'inline-flex';
      if (btnPrint) btnPrint.style.display = 'inline-flex';
      if (btnPay) btnPay.style.display = 'inline-flex';
      if (btnDeliveryOrders) btnDeliveryOrders.style.display = 'inline-flex';
      if (btnKitchen) btnKitchen.style.display = 'inline-flex';

      break;
      
    case 'pickup':
      document.getElementById('ord-phone').removeAttribute('readonly');
      if (btnFrezzOrders) btnFrezzOrders.style.display = 'inline-flex';
      if (btnPrint) btnPrint.style.display = 'inline-flex';
      if (btnPay) btnPay.style.display = 'inline-flex';
      // if (btnPickupOrders) btnPickupOrders.style.display = 'inline-flex';
      if (btnKitchen) btnKitchen.style.display = 'inline-flex';

      break;
      
    case 'dine-in':
      document.getElementById('ord-phone').removeAttribute('readonly');
      if (btnPrint) btnPrint.style.display = 'inline-flex';
      if (btnPay) btnPay.style.display = 'inline-flex';
      if (btnKitchen) btnKitchen.style.display = 'inline-flex';
      break;
      
    default:
      if (btnConfirmSave) btnConfirmSave.style.display = 'inline-flex';
  }

  // show/hide fields
  document.getElementById('ord-address-wrap').style.display = type === 'delivery' ? 'flex' : 'none';
  document.getElementById('ord-fee-wrap').style.display     = type === 'delivery' ? 'flex' : 'none';
  document.getElementById('ord-table-wrap').style.display   = type === 'dine-in'  ? 'flex' : 'none';

  // ✅✅✅ التعديل الجديد: إخفاء order-build-screen وإظهار module-customers بدلاً منه ✅✅✅
  if(type==='delivery'){
  document.getElementById('ord-phone').setAttribute('readonly', true);
  document.getElementById('order-type-screen').style.display = 'none';
  document.getElementById('order-build-screen').style.display = 'none';  // مخفي
  document.getElementById('module-customers').style.display = 'block';    
  }else{
  document.getElementById('order-type-screen').style.display = 'none';
  document.getElementById('order-build-screen').style.display = 'block';  // مخفي
  document.getElementById('module-customers').style.display = 'none';    
  }

  // reset cat buttons
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('cat-all').classList.add('active');
  loadMenu();
  renderMenuGrid();
  renderOrderItems();
}

// ===== MENU GRID =====
function filterCat(cat, btn) {
  currentCat = cat;
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderMenuGrid();
}

function renderMenuGrid() {
  const search   = document.getElementById('menu-search-order')?.value.toLowerCase() || '';
  const filtered = menuCache.filter(item => {
    const matchCat    = currentCat === 'all' || item.category === currentCat;
    const matchSearch = !search ||
      item.nameAr.includes(search) ||
      item.name.toLowerCase().includes(search);
    return item.isAvailable && matchCat && matchSearch;
  });

  const grid = document.getElementById('menu-grid-order');
  if (!filtered.length) {
    grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:40px;
      color:var(--text-dim); font-size:14px;">لا توجد أصناف</div>`;
    return;
  }

  grid.innerHTML = filtered.map(item => {
    const inCart = orderItems.find(i => i.id === item.id);
    return `
      <div class="menu-prod-card ${inCart ? 'in-cart' : ''}" onclick="addItemToOrder2('${item.id}')">
        ${inCart ? `<div class="menu-prod-badge">${inCart.qty}</div>` : ''}
        <div class="menu-prod-name">${item.nameAr}</div>
        <div class="menu-prod-cat">${item.category}</div>
        <div class="menu-prod-price">${item.price} ج</div>
      </div>`;
  }).join('');
}

// ===== CART =====
function changeQty(idx, delta) {
  const item = orderItems[idx];
  
  // لو locked → مش هيتغير خالص
  if (item._locked) return;
  
  // لو مش locked → الحد الأدنى هو 1
  orderItems[idx].qty = Math.max(1, orderItems[idx].qty + delta);
  renderOrderItems();
  renderMenuGrid();
}

function removeItem(idx) {
  orderItems.splice(idx, 1);
  renderOrderItems();
  renderMenuGrid();
}

function recalcCart() {
  const fee = orderType === 'delivery'
    ? (parseFloat(document.getElementById('ord-fee')?.value) || 0) : 0;
  const itemsTotal = orderItems.reduce((s, i) => {
    const extrasTotal = i.extras.reduce((es, ex) => es + ex.price, 0);
    return s + (i.price + extrasTotal) * i.qty;
  }, 0);
  const total = itemsTotal + fee;
  document.getElementById('order-total').textContent = total + ' ج';
  return total;
}

function renderOrderItems() {
  const list = document.getElementById('order-items-list');
  recalcCart();

  if (!orderItems.length) {
    list.innerHTML = `<div style="text-align:center; padding:40px 0;
      color:var(--text-dim); font-size:13px;">لم تختر أي صنف بعد</div>`;
    return;
  }

  list.innerHTML = orderItems.map((item, idx) => {
    const extrasTotal = item.extras.reduce((s, ex) => s + ex.price, 0);
    const lineTotal   = (item.price + extrasTotal) * item.qty;
    return `
      <div style="background:var(--surface2); border-radius:var(--radius-sm);
        border:1px solid var(--border); padding:10px 12px;
        display:flex; flex-direction:column; gap:6px;">

        <div style="display:flex; align-items:center; gap:6px;">
          <span style="flex:1; font-size:13px; font-weight:500;">${item.name}</span>
          <button onclick="changeQty(${idx},-1)"
            style="width:22px;height:22px;border-radius:4px;border:1px solid var(--border);
            background:transparent;color:var(--text);cursor:pointer;font-size:13px;">−</button>
          <span style="min-width:18px;text-align:center;font-size:13px;">${item.qty}</span>
          <button onclick="changeQty(${idx},1)"
            style="width:22px;height:22px;border-radius:4px;border:1px solid var(--border);
            background:transparent;color:var(--text);cursor:pointer;font-size:13px;">+</button>
          <span style="color:var(--gold);font-weight:700;font-size:13px;min-width:50px;text-align:left;">
            ${lineTotal} ج
          </span>
          <button onclick="removeItem(${idx})"
            style="background:none;border:none;color:var(--danger);cursor:pointer;font-size:16px;padding:0;">×</button>
        </div>

        ${item.extras.length ? `
          <div style="display:flex;flex-wrap:wrap;gap:4px;">
            ${item.extras.map(ex => `
              <span style="font-size:11px;padding:2px 8px;border-radius:10px;
                background:var(--gold-dim);color:var(--gold);border:1px solid rgba(201,168,76,0.3);">
                ${ex.name}${ex.price ? ` +${ex.price}ج` : ''}
              </span>`).join('')}
          </div>` : ''}

        ${item.comment ? `
          <div style="font-size:11px;color:var(--text-muted);font-style:italic;">
            📝 ${item.comment}
          </div>` : ''}

        <button onclick="openItemOptions(${idx})"
          style="align-self:flex-start;padding:3px 10px;border-radius:6px;
          border:1px solid var(--border);background:transparent;color:var(--text-muted);
          font-size:11px;font-family:inherit;cursor:pointer;"
          onmouseover="this.style.borderColor='var(--gold)';this.style.color='var(--gold)'"
          onmouseout="this.style.borderColor='var(--border)';this.style.color='var(--text-muted)'">
          ⚙️ إضافات / ملاحظة
        </button>
      </div>`;
  }).join('');
}

// ===== ITEM OPTIONS =====
function openItemOptions(idx) {
  currentItemIdx = idx;
  const item = orderItems[idx];
  document.getElementById('item-options-title').textContent = `خيارات: ${item.name}`;
  document.getElementById('item-comment').value = item.comment || '';

  document.getElementById('extras-list').innerHTML = DEFAULT_EXTRAS.map(ex => {
    const selected = item.extras.find(e => e.id === ex.id);
    return `
      <div class="extra-row ${selected ? 'selected' : ''}" id="extra-row-${ex.id}"
        onclick="toggleExtra('${ex.id}','${ex.name}',${ex.price})">
        <input type="checkbox" class="extra-checkbox" id="extra-${ex.id}"
          ${selected ? 'checked' : ''}
          onclick="event.stopPropagation();toggleExtra('${ex.id}','${ex.name}',${ex.price})"/>
        <span style="flex:1;font-size:13px;">${ex.name}</span>
        <span style="font-size:12px;color:${ex.price ? 'var(--gold)' : 'var(--text-dim)'};font-weight:500;">
          ${ex.price ? '+' + ex.price + ' ج' : 'مجاناً'}
        </span>
      </div>`;
  }).join('');

  openModal('modal-item-options');
}

function toggleExtra(id, name, price) {
  if (currentItemIdx === null) return;
  const item   = orderItems[currentItemIdx];
  const exists = item.extras.findIndex(e => e.id === id);
  const row    = document.getElementById('extra-row-' + id);
  const chk    = document.getElementById('extra-' + id);
  if (exists >= 0) {
    item.extras.splice(exists, 1);
    row?.classList.remove('selected');
    if (chk) chk.checked = false;
  } else {
    item.extras.push({ id, name, price });
    row?.classList.add('selected');
    if (chk) chk.checked = true;
  }
}

function addCustomExtra() {
  const list   = document.getElementById('extras-list');
  const uid    = 'c_' + Date.now();
  const div    = document.createElement('div');
  div.style.cssText = 'display:flex;gap:8px;align-items:center;';
  div.innerHTML = `
    <input placeholder="اسم الإضافة" id="cn-${uid}"
      style="flex:1;background:var(--surface);border:1px solid var(--border);
      border-radius:var(--radius-sm);padding:7px 10px;color:var(--text);
      font-size:12px;font-family:inherit;outline:none;"/>
    <input type="number" placeholder="السعر" id="cp-${uid}" min="0" value="0"
      style="width:65px;background:var(--surface);border:1px solid var(--border);
      border-radius:var(--radius-sm);padding:7px 8px;color:var(--text);
      font-size:12px;font-family:inherit;outline:none;"/>
    <button onclick="saveCustomExtra('${uid}',this.parentElement)"
      style="padding:7px 12px;border-radius:var(--radius-sm);border:none;
      background:var(--gold);color:#1a1200;font-size:12px;font-family:inherit;cursor:pointer;">✓</button>`;
  list.appendChild(div);
}

function saveCustomExtra(uid, el) {
  const name  = document.getElementById('cn-' + uid)?.value.trim();
  const price = parseFloat(document.getElementById('cp-' + uid)?.value) || 0;
  if (!name) return;
  if (currentItemIdx !== null)
    orderItems[currentItemIdx].extras.push({ id: uid, name, price });
  el.outerHTML = `
    <div class="extra-row selected">
      <input type="checkbox" class="extra-checkbox" checked onclick="return false;"/>
      <span style="flex:1;font-size:13px;">${name}</span>
      <span style="font-size:12px;color:var(--gold);font-weight:500;">
        ${price ? '+' + price + ' ج' : 'مجاناً'}
      </span>
    </div>`;
}

function confirmItemOptions() {
  if (currentItemIdx !== null)
    orderItems[currentItemIdx].comment = document.getElementById('item-comment').value.trim();
  closeModal('modal-item-options');
  renderOrderItems();
}

// ===== SAVE ORDER =====
async function saveOrder() {
  let name  = document.getElementById('ord-name').value.trim();
  let phone = document.getElementById('ord-phone').value.trim();
  const addr  = document.getElementById('ord-address').value.trim();
  if (!name)                       name = 'عميل عام';
  if (!phone || phone.length < 10) phone = '00000000000';
  if (orderType === 'delivery' && !addr) { showToast('ادخل عنوان التوصيل', 'error');   return; }
  if (!orderItems.length)                { showToast('أضف صنف واحد على الأقل', 'error'); return; }

  const currentToken = window.token || localStorage.getItem('km_token');
  if (!currentToken) { showToast('انتهت الجلسة', 'error'); doLogout(); return; }
  window.token = currentToken;
  token        = currentToken;

  const total = recalcCart();
  const fee   = orderType === 'delivery' ? (parseFloat(document.getElementById('ord-fee').value) || 0) : 0;

  const body = {
    customer: { name, phone, address: addr },
    type:     orderType,
    items:    orderItems.map(i => ({
      menuItem: i.id,
      name:     i.name,
      price:    i.price + i.extras.reduce((s, ex) => s + ex.price, 0),
      quantity: i.qty,
      notes:    [i.extras.map(ex => ex.name).join(', '), i.comment].filter(Boolean).join(' | '),
    })),
    totalAmount:  total,
    deliveryFee:  fee,
    notes:        document.getElementById('ord-notes').value.trim(),
    tableNumber:  document.getElementById('ord-table')?.value || null,
  };

  const btn = document.getElementById('btn-pay');
  // btn.disabled = true; btn.textContent = 'جاري الحفظ...';
//  console.log(body);
 
  try {
    const d = await api('/orders', 'POST', body);
    lastSavedOrder = d.order;
    showToast(`✅ تم إنشاء ${d.order.orderNumber}`, 'success');

    // اظهر دفع وطباعة
    btn.style.display = 'none';
    document.getElementById('btn-pay').style.display   = 'inline-flex';
    document.getElementById('btn-print').style.display = 'inline-flex';
    console.log("id order: "+d.order.id);
    
    return d.order;
  } catch (e) {
    showToast(e.message, 'error');
    btn.disabled = false;
  }
}
const saveFrezzOrder = async () => {
  console.log('Frezz Orders Fun ...............?');
  
} 

// ===== PAYMENT =====
// function openPayment() {
//   const total = recalcCart();
//   document.getElementById('payment-total').textContent = total + ' ج';
//   document.getElementById('paid-amount').value = '';
//   document.getElementById('change-amount').textContent = '0 ج';
//   selectPayMethod('cash');
//   openModal('modal-payment');
// }

function selectPayMethod(method) {
  payMethod = method;
  document.getElementById('pay-cash').classList.toggle('active', method === 'cash');
  document.getElementById('pay-card').classList.toggle('active', method === 'card');
  document.getElementById('cash-wrap').style.display = method === 'cash' ? 'flex' : 'none';
  document.getElementById('cash-wrap').style.flexDirection = 'column';
  document.getElementById('cash-wrap').style.gap = '6px';
}

function calcChange() {
  const total = recalcCart();
  const paid  = parseFloat(document.getElementById('paid-amount').value) || 0;
  const change = paid - total;
  const el = document.getElementById('change-amount');
  el.textContent = (change >= 0 ? change : 0) + ' ج';
  el.style.color = change >= 0 ? 'var(--success)' : 'var(--danger)';
}

// ===== CHECK BEFORE PAYMENT =====
// async function canProceedToPayment() {
//   console.log(currentShift);
  
//   // ① تحقق من الشيفت
//   if (!currentShift || !currentShift.isOpen) {
//     try {
//       const res = await api('/shifts/current', 'GET');
//       if (!res.shift) {
//         showToast('⚠️ مفيش وردية مفتوحة — كلم المدير', 'error');
//         return false;
//       }
//       currentShift = res.shift;
//     } catch (e) {
//       showToast('⚠️ مفيش وردية مفتوحة', 'error');
//       return false;
//     }
//   }

//   // ② تحقق من الدرج
//   if (!currentDrawer || !currentDrawer.isOpen) {
//     try {
//       const deviceKey = getDeviceKey();
//       const res = await api(`/drawers/current`, 'post', { deviceToken: deviceKey });
//       if (!res.drawer) {
//         showToast('⚠️ مفيش درج مفتوح — افتح الدرج الأول', 'error');
//         return false;
//       }
//       currentDrawer = res.drawer;
//       console.log(currentDrawer);
      
//     } catch (e) {
//       showToast('⚠️ تعذر التحقق من الدرج', 'error');
//       return false;
//     }
//   }

//   return true; // ✅ كل حاجة تمام
// }
async function canProceedToPayment() {

  // ① لو عندنا شيفت محلياً — كمّل
  if (currentShift?.isopen) return true;

  try {
    const deviceToken = localStorage.getItem('km_device_token');
    const res = await api('/drawers/current', 'POST', { deviceToken });
    
    if (!res.currentShift) {
      showToast('⚠️ مفيش وردية مفتوحة — كلم المدير', 'error');
      return false;
    }

    // ② حدّث الـ globals
    currentShift  = res.currentShift;
    currentDrawer = res.drawer || null;

    if (!currentDrawer) {
      showToast('⚠️ مفيش درج مفتوح — افتح الدرج الأول', 'error');
      return false;
    }

    return true;

  } catch (e) {
    showToast('⚠️ تعذر التحقق', 'error');
    return false;
  }
}
// ===== OPEN PAYMENT (عدّل الموجودة) =====
async function openPayment() {
  
  // ← تحقق الأول
  const canPay = await canProceedToPayment();
  if (!canPay) return;

  const total = recalcCart();
  document.getElementById('payment-total').textContent = total + ' ج';
  document.getElementById('paid-amount').value = '';
  document.getElementById('change-amount').textContent = '0 ج';
  selectPayMethod('cash');
  openModal('modal-payment');
}
// ===== PAY ORDER =====openPayment
async function payOrder(orderId, method) {
  try {
    const d = await api(`/orders/${orderId}/pay`, 'POST', { 
      paymentMethod: method,
      shiftId:  currentShift?.id  || null,
      drawerId: currentDrawer?.id || null,
    });
    return d.order;
  } catch (e) {
    showToast(e.message, 'error');
    return null;
  }
}

// ===== CONFIRM PAYMENT =====
async function confirmPayment() {

  // ① احفظ الأوردر
  const savedOrder = await saveOrder();
  if (!savedOrder) return;

  // ② لو كاش — لازم دراور مفتوح
  if (payMethod === 'cash' && !assertDrawerOpen()) {
    // ✅ الأوردر اتحفظ بس مدفعش — نبّه وامسح
    showToast(`✅ تم حفظ الأوردر ${savedOrder.orderNumber} بدون دفع`, 'warning');
    orderItems     = [];
    lastSavedOrder = null;
    showOrderTypeScreen();
    return;
  }

  closeModal('modal-payment');

  try {
    const paidOrder = await payOrder(savedOrder.id, payMethod);
    if (!paidOrder) {
      // ✅ الدفع فشل — الأوردر اتحفظ بس
      showToast(`⚠️ تم حفظ الأوردر ${savedOrder.orderNumber} — الدفع فشل`, 'warning');
      orderItems     = [];
      lastSavedOrder = null;
      showOrderTypeScreen();
      return;
    }

    if (currentDrawer) {
      await recordDrawerTransaction(paidOrder);
    }

    lastSavedOrder = paidOrder;
    printOrder();

    showToast('✅ تم تسجيل الدفع بنجاح', 'success');

    orderItems     = [];
    lastSavedOrder = null;
    showOrderTypeScreen();

  } catch (e) {
    // ✅ حتى لو في error — امسح وارجع
    showToast(`⚠️ تم حفظ الأوردر ${savedOrder?.orderNumber} — ${e.message || 'خطأ في الدفع'}`, 'warning');
    orderItems     = [];
    lastSavedOrder = null;
    showOrderTypeScreen();
  }
}
// ===== ASSERT DRAWER OPEN =====
function assertDrawerOpen() {
  if (!currentDrawer) {
    showToast('⚠️ لازم تفتح الدرج الأول', 'error');
    return false;
  }
  if (!currentDrawer.isOpen) {
    showToast('⚠️ الدرج مش مفتوح', 'error');
    return false;
  }
  return true;
}

// ===== RECORD DRAWER TRANSACTION =====
async function recordDrawerTransaction(order) {
  if (!currentDevice || !currentDrawer) return;
  try {
    const deviceToken = localStorage.getItem('km_device_token');

    await api('/drawers/transaction', 'POST', {
      deviceToken:deviceToken,
      drawerId:      currentDrawer.id,
      deviceId:      currentDevice.id,
      shiftId:       currentShift?.id,
      orderId:       order.id,
      orderNumber:   order.orderNumber  || order.ordernumber,
      amount:        order.totalAmount  || order.totalamount,
      paymentMethod: order.paymentMethod || order.paymentmethod,
      staffId:       currentUser?.id    || null,
      staffName:     currentUser?.name  || null,
      type:          'in',
    });
  } catch (e) {
    console.error('خطأ في تسجيل العملية:', e);
  }
}
// ===== PRINT =====
function printOrder() {
  if (!lastSavedOrder) return;
  const o = lastSavedOrder;
  const typeLabel = { delivery: 'توصيل', pickup: 'استلام', 'dine-in': 'صالة' };
  const win = window.open('', '_blank', 'width=400,height=600');
  win.document.write(`
    <html dir="rtl"><head>
    <meta charset="UTF-8"/>
    <style>
      body { font-family: Arial, sans-serif; font-size: 14px; padding: 20px; direction: rtl; }
      h2   { text-align: center; margin-bottom: 4px; }
      .sub { text-align: center; color: #888; font-size: 12px; margin-bottom: 16px; }
      hr   { border: none; border-top: 1px dashed #ccc; margin: 10px 0; }
      .row { display: flex; justify-content: space-between; margin: 4px 0; }
      .total { font-size: 18px; font-weight: bold; }
    </style>
    </head><body>
    <h2>خدمة مطعمك 🍽️</h2>
    <div class="sub">${new Date().toLocaleString('ar-EG')}</div>
    <hr/>
    <div class="row"><span>رقم الأوردر</span><strong>${o.orderNumber}</strong></div>
    <div class="row"><span>النوع</span><span>${typeLabel[o.type]}</span></div>
    <div class="row"><span>العميل</span><span>${o.customer?.name || ''}</span></div>
    <div class="row"><span>التليفون</span><span>${o.customer?.phone || ''}</span></div>
    ${o.customer?.address ? `<div class="row"><span>العنوان</span><span>${o.customer.address}</span></div>` : ''}
    <hr/>
    ${o.items.map(i => `
      <div class="row">
        <span>${i.name} × ${i.quantity}</span>
        <span>${i.price * i.quantity} ج</span>
      </div>
      ${i.notes ? `<div style="font-size:11px;color:#888;margin-right:10px;">📝 ${i.notes}</div>` : ''}`
    ).join('')}
    <hr/>
    ${o.deliveryFee ? `<div class="row"><span>رسوم التوصيل</span><span>${o.deliveryFee} ج</span></div>` : ''}
    <div class="row total"><span>الإجمالي</span><span>${o.totalAmount} ج</span></div>
    ${o.notes ? `<hr/><div style="font-size:12px;color:#888;">📝 ${o.notes}</div>` : ''}
    <hr/>
    <div style="text-align:center;font-size:11px;color:#aaa;margin-top:12px;">شكراً لزيارتكم ❤️</div>
    </body></html>`);
  win.document.close();
  win.print();
}

// ===== LOAD ORDERS TABLE =====
async function loadOrders() {
  showOrdersTable();
}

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
      tbody.innerHTML = `<tr><td colspan="8" class="empty-state">
        <div class="icon">📋</div><p>لا توجد طلبات</p></td></tr>`;
      return;
    }
    tbody.innerHTML = d.orders.map(o => `
      <tr>
        <td><strong>${o.orderNumber}</strong></td>
        <td>${o.customer.name}</td>
        <td style="color:var(--text-muted)">${o.customer.phone}</td>
        <td><span class="badge badge-${o.type}">${typeLabel(o.type)}</span></td>
        <td><strong>${o.totalAmount} ج</strong></td>
        <td><span class="badge badge-${o.status}">${statusLabel(o.status)}</span></td>
        <td style="color:var(--text-muted);font-size:12px">
          ${new Date(o.createdAt).toLocaleDateString('ar-EG')}
        </td>
        <td>
          <div class="status-actions">
            ${nextStatuses(o.status).map(s =>
              `<button class="status-btn" onclick="updateStatus('${o._id}','${s}')">
                ${statusLabel(s)}
              </button>`
            ).join('')}
          </div>
        </td>
      </tr>`).join('');
  } catch (e) {
    showToast('خطأ في تحميل الطلبات: ' + e.message, 'error');
  }
}
async function loadOrderCategoryTabs() {
  try {
    const { categories } = await api('/categories');
    const container = document.getElementById('order-cat-tabs');

    // امسح الكل غير زرار "الكل"
    container.innerHTML = `
      <button class="cat-btn active" id="cat-all" onclick="filterCat('all', this)">الكل</button>
      ${categories.map(c => `
        <button class="cat-btn" onclick="filterCat('${c.name}', this)">
          ${c.icon} ${c.name}
        </button>`).join('')}
    `;
  } catch (e) {
    console.error('فشل تحميل الكاتيجوري:', e);
  }
}


// ===== تحديث الأزرار حسب نوع الطاولة =====
function updateOrderButtonsByType() {
  const typeBadge = document.getElementById('current-type-badge');
  if (!typeBadge) return;
  
  const orderType = typeBadge.textContent.trim().toLowerCase();
  const btnPrint = document.getElementById('btn-print');
  const btnPay = document.getElementById('btn-pay');
  const btnKitchen = document.getElementById('btn-kitchen'); // 👨‍🍳 ارسال مطبخ
  const btnConfirm = document.getElementById('btn-confirm-save'); // ✅ تأكيد الأوردر
  const btnDeliveryOrders = document.getElementById('btn-delivery-orders'); // 📝 فتح اوردرات التوصيل
  const btnPickupOrders = document.getElementById('btn-pickup-orders'); // 📝 فتح أوردرات التيك أواي
  
  // إخفاء كل الأزرار أولاً
  [btnPrint, btnPay, btnKitchen, btnConfirm, btnDeliveryOrders, btnPickupOrders].forEach(btn => {
    if (btn) btn.style.display = 'none';
  });
  
  // إظهار الأزرار المناسبة حسب النوع
  switch(orderType) {
    case 'توصيل':
    case 'delivery':
      if (btnPrint) btnPrint.style.display = 'inline-flex';
      if (btnKitchen) btnKitchen.style.display = 'inline-flex'; // ✅ ارسال مطبخ
      if (btnPay) btnPay.style.display = 'inline-flex';
          btnDeliveryOrders.style.display = 'inline-flex'; // ✅ فتح أوردرات التوصيل
      break;
      
    case 'خارجي':
    case 'pickup':
      if (btnPrint) btnPrint.style.display = 'inline-flex';
      if (btnKitchen) btnKitchen.style.display = 'inline-flex'; // ✅ ارسال مطبخ
      if (btnPay) btnPay.style.display = 'inline-flex';
        btnPickupOrders.style.display = 'inline-flex'; // ✅ فتح أوردرات التيك أواي
      break;
      
    case 'صالة':
    case 'dine-in':
      if (btnPrint) btnPrint.style.display = 'inline-flex';
      if (btnPay) btnPay.style.display = 'inline-flex';
      if (btnKitchen) btnKitchen.style.display = 'inline-flex'; // ✅ ارسال مطبخ
      break;
      
    default:
      // Default: إظهار تأكيد الأوردر
      if (btnConfirm) btnConfirm.style.display = 'inline-flex';
  }
}
const sendkitchen=async()=>{
    const o = await saveOrder();
    showOrderTypeScreen();
    console.log(o);
}

// ===== فتح أوردر موجود =====
async function openExistingOrder(orderId) {
  try {
    console.log(orderId);
    
    const d = await api(`/orders/${orderId}`);
    const order = d.order;
    console.log(d);

    const isKitchen = order.status === 'preparing';

    // حمّل المنيو والكاتيجوري
    await loadOrderCategoryTabs();
    loadMenu();

    // فرّغ السلة
    orderItems = [];

    // عبّي بيانات الأوردر
    document.getElementById('ord-name').value    = order.customer?.name    || '';
    document.getElementById('ord-phone').value   = order.customer?.phone   || '';
    document.getElementById('ord-address').value = order.customer?.address || '';
    document.getElementById('ord-fee').value     = order.deliveryFee       || 0;

    // اعرض الأيتمز الموجودة
    orderItems = (order.items || []).map(i => ({
      id:      i.menuItem,
      name:    i.name,
      price:   i.price,
      qty:     i.quantity,
      extras:  [],
      comment: i.notes || '',
      _locked: true   // ← الأيتمز الأصلية مش هتتمسح
    }));

    // حالة الأوردر
    lastSavedOrder  = order;
    window._editingOrderId     = order.id;
    window._editingOrderStatus = order.status;

    // badge
    const labels  = { delivery: '🚗 توصيل', pickup: '🥡 خارجي', 'dine-in': '🍽️ صالة' };
    const classes  = { delivery: 'badge-delivery', pickup: 'badge-pickup', 'dine-in': 'badge-dine-in' };
    const badge   = document.getElementById('current-type-badge');
    badge.textContent = labels[order.type];
    badge.className   = 'badge ' + classes[order.type];
    orderType = order.type;

    // الأزرار
    const btnPay     = document.getElementById('btn-pay');
    const btnPrint   = document.getElementById('btn-print');
    const btnConfirm = document.getElementById('btn-confirm-save');
    const btnKitchen = document.getElementById('btn-kitchen');
    const btnAdd     = document.getElementById('btn-add-to-order');

    [btnPay, btnPrint, btnConfirm, btnKitchen].forEach(b => { if(b) b.style.display = 'none'; });

    if (isKitchen) {
      // ← وضع الإضافة
      document.getElementById('order-screen-title').textContent = `إضافة على ${order.orderNumber}`;
      if (btnAdd)   btnAdd.style.display   = 'inline-flex';
      if (btnPrint) btnPrint.style.display = 'inline-flex';

      // الأيتمز الأصلية read-only بصرياً
      renderOrderItems(true);
    } else {
      // ← وضع العرض فقط
      document.getElementById('order-screen-title').textContent = `عرض ${order.orderNumber}`;
      // عطّل إضافة أصناف جديدة
      document.getElementById('menu-grid-order').style.pointerEvents = 'none';
      document.getElementById('menu-grid-order').style.opacity       = '0.4';
      if (btnPrint) btnPrint.style.display = 'inline-flex';
      renderOrderItems(false);
    }

    // اعرض الشاشة
    document.getElementById('order-type-screen').style.display  = 'none';
    document.getElementById('order-build-screen').style.display = 'block';
    closeModal('modal-delivery-orders')
    renderMenuGrid();

  } catch (e) {
    showToast('خطأ في فتح الأوردر: ' + e.message, 'error');
  }
}

// ===== تأكيد الإضافة على الأوردر =====
async function confirmAddToOrder() {
  const orderId = window._editingOrderId;
  if (!orderId) return;

  // الأيتمز الجديدة فقط (مش الـ locked)
  const newItems = orderItems
    .filter(i => !i._locked)
    .map(i => ({
      menuItem: i.id,
      name:     i.name,
      price:    i.price + (i.extras?.reduce((s, ex) => s + ex.price, 0) || 0),
      quantity: i.qty,
      notes:    [i.extras?.map(ex => ex.name).join(', '), i.comment].filter(Boolean).join(' | ')
    }));

  if (!newItems.length) {
    showToast('مفيش أصناف جديدة اتضافت', 'error');
    return;
  }

  try {
    const d = await api(`/orders/${orderId}/add-items`, 'PUT', { items: newItems });
    lastSavedOrder = d.order;
    showToast(`✅ تم إضافة ${newItems.length} صنف على الأوردر`, 'success');
    printOrder(); // طباعة تذكرة بالإضافات الجديدة بس
    
    // reset
    orderItems             = [];
    window._editingOrderId = null;
    showOrderTypeScreen();
  } catch (e) {
    showToast(e.message, 'error');
  }
}
function renderOrderItems(allowEdit = true) {
  const list = document.getElementById('order-items-list');
  recalcCart();

  if (!orderItems.length) {
    list.innerHTML = `<div style="text-align:center; padding:40px 0;
      color:var(--text-dim); font-size:13px;">لم تختر أي صنف بعد</div>`;
    return;
  }

  list.innerHTML = orderItems.map((item, idx) => {
    const extrasTotal = item.extras?.reduce((s, ex) => s + ex.price, 0) || 0;
    const lineTotal   = (item.price + extrasTotal) * item.qty;
    const isLocked    = item._locked;

    return `
      <div style="background:var(--surface2); border-radius:var(--radius-sm);
        border:1px solid ${isLocked ? 'var(--border)' : 'var(--gold)'}; 
        padding:10px 12px; display:flex; flex-direction:column; gap:6px;
        opacity:${isLocked ? '0.7' : '1'}">

        ${isLocked ? `<div style="font-size:10px; color:var(--text-muted);">📌 موجود مسبقاً</div>` : ''}

        <div style="display:flex; align-items:center; gap:6px;">
          <span style="flex:1; font-size:13px; font-weight:500;">${item.name}</span>
          ${!isLocked && allowEdit ? `
            <button onclick="changeQty(${idx},-1)" style="width:22px;height:22px;border-radius:4px;border:1px solid var(--border);background:transparent;color:var(--text);cursor:pointer;font-size:13px;">−</button>
            <span style="min-width:18px;text-align:center;font-size:13px;">${item.qty}</span>
            <button onclick="changeQty(${idx},1)" style="width:22px;height:22px;border-radius:4px;border:1px solid var(--border);background:transparent;color:var(--text);cursor:pointer;font-size:13px;">+</button>
            <button onclick="removeItem(${idx})" style="background:none;border:none;color:var(--danger);cursor:pointer;font-size:16px;padding:0;">×</button>
          ` : `<span style="min-width:18px;text-align:center;font-size:13px;">×${item.qty}</span>`}
          <span style="color:var(--gold);font-weight:700;font-size:13px;min-width:50px;text-align:left;">
            ${lineTotal} ج
          </span>
        </div>
      </div>`;
  }).join('');
}
function addItemToOrder2(itemId) {
  if (!menuCache.length) { showToast('جاري تحميل المنيو...', 'error'); return; }

  const item = menuCache.find(m => String(m.id) === String(itemId));
  if (!item) return;

  const existing = orderItems.find(i => String(i.id) === String(itemId) && !i._locked);
  
  if (existing) {
    // زوّد على الـ unlocked بس
    existing.qty++;
  } else {
    // سواء مش موجود أو موجود بس locked → ضيف جديد
    orderItems.push({ 
      id:      item.id, 
      name:    item.nameAr, 
      price:   Number(item.price), 
      qty:     1, 
      extras:  [], 
      comment: '',
      _locked: false
    });
  }

  renderOrderItems(true);
  renderMenuGrid();
}