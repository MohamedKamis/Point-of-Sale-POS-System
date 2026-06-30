/* ═══════════════════════════════════════
   DELIVERY TRIPS SYSTEM
   fixes:
   1. إنهاء الرحلة بدون أسئلة — زرارين بس (بيستنى / انتهى)
   2. تسوية صح تشمل cashier_return
   3. قايمة الدليفري مرتبة حسب الدور (queue_position)
   4. مفيش زرار "سجّل تسليم" — الأوردرات بتتسجل delivered أوتوماتيك
═══════════════════════════════════════ */

const TS = {
  orders: [],
  riders: [],
  trips:  [],
  selO:   new Set(),
  selR:   null
};

// ─── INIT ──────────────────────────────────────────────────────────────────
async function dtInit() {
  await Promise.all([dtLoadReady(), dtLoadRiders(), dtLoadTrips()]);
  dtGo('assign');
}

async function dtLoadReady() {
  try {
    const data = await api('/orders?type=delivery&status=ready');
    TS.orders = data.orders || [];
  } catch (e) { console.error('dtLoadReady', e); }
}

async function dtLoadRiders() {
  try {
    // نجيب الدليفري مرتبين حسب الدور
    const data = await api('/riders/queue');
    TS.riders = data.riders || [];
  } catch (e) {
    // fallback لو endpoint مش موجود
    try {
      const data = await api('/riders?is_active=true');
      TS.riders = data.riders || [];
    } catch (e2) { console.error('dtLoadRiders', e2); }
  }
}

async function dtLoadTrips() {
  try {
    const data = await api('/trips?status=active');
    TS.trips = data.trips || [];
  } catch (e) { console.error('dtLoadTrips', e); }
}

// ─── TAB ROUTER ────────────────────────────────────────────────────────────
function dtGo(pane) {
  ['assign', 'trips', 'settle','raond'].forEach(p => {
    const panel = document.getElementById('pane-' + p);
    const tb    = document.getElementById('dt-tb-' + p);
    if (panel) panel.style.display = p === pane ? 'block' : 'none';
    if (tb) tb.classList.toggle('on', p === pane);
  });
  if (pane === 'assign') dtRenderAssign();
  if (pane === 'trips')  dtRenderTrips();
  if (pane === 'settle') dtRenderSettle();
  // if (pane === 'settle') ;
}

// ─── TAB 1: ASSIGN ─────────────────────────────────────────────────────────
function dtRenderAssign() {
  _renderOrders();
  _renderRiderList();
  _updateAssignBtn();
  _updateSelBar();
}

function _renderOrders() {
  const el  = document.getElementById('olist');
  const cnt = document.getElementById('ocnt');
  if (!el) return;
  if (cnt) cnt.textContent = TS.orders.length ? `${TS.orders.length} أوردر` : '';

  if (!TS.orders.length) {
    el.innerHTML = '<div style="text-align:center;color:var(--mut);padding:30px;font-size:12px;">لا توجد أوردرات جاهزة</div>';
    return;
  }

  el.innerHTML = TS.orders.map(o => {
    const sel  = TS.selO.has(o.id);
    const name = o.customer?.name || o.customer_name || '—';
    const addr = o.customer?.address || '—';
    return `
      <div onclick="dtToggleOrder(${o.id})"
        style="display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:6px;
        margin-bottom:5px;cursor:pointer;
        background:${sel ? 'rgba(212,168,75,0.1)' : 'var(--sur)'};
        border:1px solid ${sel ? 'var(--gold)' : 'var(--brd2)'};transition:all .12s;">
        <input type="checkbox" ${sel ? 'checked' : ''}
          onclick="event.stopPropagation();dtToggleOrder(${o.id})"
          style="accent-color:var(--gold);width:13px;height:13px;cursor:pointer;flex-shrink:0;"/>
        <span style="font-size:10px;color:var(--mut);min-width:28px;">#${o.orderNumber}</span>
        <span style="flex:1;font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${name}</span>
        <span style="font-size:11px;color:var(--mut);">${addr}</span>
        <span style="font-size:12px;font-weight:700;color:var(--gold);white-space:nowrap;">${o.totalAmount} ج</span>
      </div>`;
  }).join('');
}

function _renderRiderList(filter = '') {
  const el = document.getElementById('dlist');
  if (!el) return;
  el.innerHTML = dtRidersHTML(filter);
}

function dtRidersHTML(filter = '') {
  const list = TS.riders.filter(r => !filter || r.name.includes(filter));
  if (!list.length) return '<div style="color:var(--mut);font-size:12px;text-align:center;padding:16px;">لا يوجد دليفري</div>';

  return list.map((r, idx) => {
    const isOnTrip = r.on_trip || TS.trips.some(t => t.rider_id === r.id);
    const sel      = TS.selR === r.id;
    const hasQueue = r.queue_position != null;

    return `
      <div onclick="dtToggleRider(${r.id})"
        style="padding:9px 11px;border-radius:6px;margin-bottom:5px;
        cursor:${isOnTrip ? 'not-allowed' : 'pointer'};
        background:${sel ? 'rgba(91,156,240,0.1)' : 'var(--sur)'};
        border:1px solid ${sel ? '#5b9cf0' : 'var(--brd2)'};
        opacity:${isOnTrip ? '0.55' : '1'};
        transition:all .12s;">
        <div style="display:flex;align-items:center;gap:8px;">
          ${hasQueue
            ? `<div style="width:20px;height:20px;border-radius:50%;background:rgba(91,156,240,0.15);
                color:#5b9cf0;font-size:10px;font-weight:700;display:flex;align-items:center;
                justify-content:center;flex-shrink:0;">${r.queue_position}</div>`
            : `<div style="width:8px;height:8px;border-radius:50%;flex-shrink:0;background:#ccc;"></div>`
          }
          <span style="font-size:13px;font-weight:600;color:#5b9cf0;">${r.name}</span>
          ${isOnTrip ? '<span style="font-size:10px;color:var(--mut);margin-right:auto;">🔒 في رحلة</span>' : ''}
        </div>
        <div style="font-size:10px;color:var(--mut);margin-top:3px;padding-right:28px;">
          ${isOnTrip ? 'في رحلة — لازم ينهيها الأول' : hasQueue ? `دور ${r.queue_position}` : 'بدون دور'}
        </div>
      </div>`;
  }).join('');
}

function dtFilterRiders(v) {
  _renderRiderList(v);
}

function _updateSelBar() {
  const bar = document.getElementById('selbar');
  const sc  = document.getElementById('sc');
  const sa  = document.getElementById('sa');
  if (!bar) return;
  const count = TS.selO.size;
  const total = [...TS.selO].reduce((s, id) => {
    const o = TS.orders.find(x => x.id === id);
    return s + Number(o?.totalAmount || 0);
  }, 0);
  bar.style.display = count > 0 ? 'flex' : 'none';
  if (sc) sc.textContent = count;
  if (sa) sa.textContent = Math.round(total) + ' ج';
}

function _updateAssignBtn() {
  const btn   = document.getElementById('abtn');
  if (!btn) return;
  const ready = TS.selO.size > 0 && TS.selR;
  const rider = TS.riders.find(r => r.id === TS.selR);
  btn.disabled    = !ready;
  btn.textContent = ready
    ? `تحميل ${TS.selO.size} أوردر على ${rider?.name || ''}`
    : 'تحميل رحلة';
}

function dtToggleOrder(id) {
  TS.selO.has(id) ? TS.selO.delete(id) : TS.selO.add(id);
  _renderOrders();
  _updateSelBar();
  _updateAssignBtn();
}

function dtToggleRider(id) {
  const isOnTrip = TS.trips.some(t => t.rider_id === id);
  if (isOnTrip) {
    alert('الدليفري ده في رحلة نشطة — لازم ينهيها الأول');
    return;
  }
  TS.selR = TS.selR === id ? null : id;
  _renderRiderList(document.getElementById('dsrch')?.value || '');
  _updateAssignBtn();
}

async function doAssign() {
  if (!TS.selO.size || !TS.selR) return;
  const btn = document.getElementById('abtn');
  if (btn) { btn.disabled = true; btn.textContent = 'جاري التحميل...'; }
  try {
    await api('/trips', 'POST', { riderId: TS.selR, orderIds: [...TS.selO] });
    TS.selO.clear();
    TS.selR = null;
    await Promise.all([dtLoadReady(), dtLoadRiders(), dtLoadTrips()]);
    dtUpdBadges();
    dtRenderAssign();
  } catch (e) {
    alert('خطأ: ' + e.message);
    if (btn) { btn.disabled = false; btn.textContent = 'تحميل رحلة'; }
  }
}

// ─── TAB 2: TRIPS ──────────────────────────────────────────────────────────
async function dtRenderTrips() {
  await dtLoadTrips();

  let doneTodayTrips = [];
  try {
    const d = await api('/trips?status=done&date=today');
    doneTodayTrips = d.trips || [];
  } catch (e) { /* اختياري */ }

  const activeEl = document.getElementById('active-list');
  const doneSec  = document.getElementById('done-sec');
  const doneEl   = document.getElementById('done-list');
  if (!activeEl) return;

  dtUpdBadges(TS.trips.length);

  activeEl.innerHTML = TS.trips.length
    ? TS.trips.map(t => _tripCard(t, true)).join('')
    : '<div style="text-align:center;color:var(--mut);padding:30px;font-size:12px;">لا توجد رحلات نشطة</div>';

  if (doneSec && doneEl) {
    if (doneTodayTrips.length) {
      doneSec.style.display = 'block';
      doneEl.innerHTML = doneTodayTrips.map(t => _tripCard(t, false)).join('');
    } else {
      doneSec.style.display = 'none';
    }
  }
}

function _tripCard(trip, isActive) {
  const ords      = trip.orders || [];
  const delivered = ords.filter(o => o.delivered_at).length;
  const collected = ords.filter(o => o.customer_paid_at)
                        .reduce((s, o) => s + Number(o.totalAmount || 0), 0);

  return `
    <div style="background:var(--sur);border:1px solid var(--brd);border-radius:8px;margin-bottom:14px;overflow:hidden;">

      <!-- رأس الكارت -->
      <div style="display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--brd);">
        <div style="width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;
          font-weight:700;font-size:13px;background:rgba(91,156,240,0.15);color:#5b9cf0;">
          ${trip.rider_name?.slice(0, 2) || '—'}
        </div>
        <div style="flex:1;">
          <div style="font-weight:700;color:#5b9cf0;">${trip.rider_name}</div>
          <div style="font-size:10px;color:var(--mut);">
            رحلة #${trip.id} · بدأت ${dtFmtTime(trip.loaded_at)} · ${ords.length} أوردر
            ${!isActive ? ' · <span style="color:#4caf7d;">✓ منتهية</span>' : ''}
          </div>
        </div>
        <div style="display:flex;gap:16px;text-align:center;">
          <div><div style="font-size:15px;font-weight:700;color:#5b9cf0;">${ords.length}</div><div style="font-size:9px;color:var(--mut);">محمّل</div></div>
          <div><div style="font-size:15px;font-weight:700;color:#4caf7d;">${delivered}</div><div style="font-size:9px;color:var(--mut);">وصّل</div></div>
          <div><div style="font-size:15px;font-weight:700;color:var(--gold);">${Math.round(collected)} ج</div><div style="font-size:9px;color:var(--mut);">حصّل</div></div>
        </div>
      </div>

      <!-- الأوردرات — بدون زرار تسليم -->
      <div style="padding:10px 12px;">
        ${ords.map(o => {
          const isPaid = !!o.customer_paid_at;
          const isDel  = !!o.delivered_at;
          const name   = o.customer?.name || '—';
          return `
            <div style="display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:6px;
              border:1px solid var(--brd);margin-bottom:5px;background:var(--sur2);">
              <span style="font-size:10px;color:var(--mut);min-width:28px;">#${o.orderNumber || o.order_id}</span>
              <span style="flex:1;font-size:12px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${name}</span>
              <span style="font-size:12px;font-weight:700;color:var(--gold);">${o.totalAmount} ج</span>
              <span style="padding:2px 8px;border-radius:20px;font-size:10px;font-weight:600;
                background:${isPaid ? 'rgba(76,175,125,0.12)' : isDel ? 'rgba(91,156,240,0.12)' : 'rgba(240,168,67,0.12)'};
                color:${isPaid ? '#4caf7d' : isDel ? '#5b9cf0' : '#f0a843'};">
                ${isPaid ? 'مدفوع' : isDel ? 'وُصّل' : 'في الطريق'}
              </span>
            </div>`;
        }).join('')}
      </div>

      <!-- فوتر — زرارين بدون سؤال -->
      ${isActive ? `
      <div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:10px 14px;border-top:1px solid var(--brd);">
        <button onclick="dtEndTrip(${trip.id}, 'waiting')"
          style="background:rgba(91,156,240,0.12);color:#5b9cf0;border:1px solid rgba(91,156,240,0.3);
          border-radius:6px;padding:8px 16px;cursor:pointer;font-size:12px;font-family:inherit;font-weight:700;">
          ↩ بيستنى رحلة جديدة
        </button>
        <button onclick="dtEndTrip(${trip.id}, 'done')"
          style="background:#4caf7d;color:#071a0e;border:1px solid #4caf7d;
          border-radius:6px;padding:8px 16px;cursor:pointer;font-size:12px;font-family:inherit;font-weight:700;">
          ✓ انتهى يومه
        </button>
      </div>` : ''}
    </div>`;
}

async function dtEndTrip(tripId, returnType) {
  try {
    await api(`/trips/${tripId}/end`, 'PATCH', { returnType });
    await Promise.all([dtLoadReady(), dtLoadRiders(), dtLoadTrips()]);
    dtUpdBadges();
    dtRenderTrips();
  } catch (e) { alert('خطأ: ' + e.message); }
}

// ─── TAB 3: SETTLE ─────────────────────────────────────────────────────────
async function dtRenderSettle() {
  const el = document.getElementById('acc-list');
  if (!el) return;
  el.innerHTML = '<div style="color:var(--mut);font-size:12px;padding:16px;text-align:center;">جاري التحميل...</div>';

  try {
    const data  = await api('/trips?status=done&date=today');
    const trips = data.trips || [];

    // تجميع حسب الدليفري
    const mp = {};
    trips.forEach(t => {
      if (!mp[t.rider_id]) mp[t.rider_id] = {
        rider_id:         t.rider_id,
        rider_name:       t.rider_name,
        total_trips:      0,
        total_orders:     0,
        delivered_orders: 0,
        collected_amount: 0,   // حصّله الدليفري من العميل
        cashier_amount:   0,   // رجع للكاشير
        settled_amount:   0,   // اتسوّى فعلاً
      };
      const r = mp[t.rider_id];
      r.total_trips++;
      r.total_orders     += Number(t.total_orders     || 0);
      r.delivered_orders += Number(t.delivered_count  || 0);
      r.collected_amount += Number(t.collected_amount || 0);
      r.settled_amount   += Number(t.settled_amount   || 0);

      // cashier_return amount — نحسبها من الـ orders الـ nested
      const ords = t.orders || [];
      ords.forEach(o => {
        if (o.trip_status === 'cashier_return') {
          r.cashier_amount += Number(o.totalAmount || 0);
        }
      });
    });

    const riders = Object.values(mp);
    if (!riders.length) {
      el.innerHTML = '<div style="text-align:center;color:var(--mut);padding:30px;font-size:12px;">لا توجد بيانات بعد</div>';
      return;
    }

    el.innerHTML = riders.map(r => {
      // المبلغ المطلوب تسويته = collected + cashier_return - اللي اتسوّى فعلاً
      const totalDue = r.collected_amount + r.cashier_amount;
      const rem      = totalDue - r.settled_amount;

      return `
        <div style="background:var(--sur);border:1px solid var(--brd);border-radius:8px;margin-bottom:14px;overflow:hidden;">
          <div style="display:flex;align-items:center;gap:12px;padding:12px 14px;border-bottom:1px solid var(--brd);">
            <div style="width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;
              font-weight:700;font-size:14px;background:rgba(91,156,240,0.15);color:#5b9cf0;">
              ${r.rider_name?.slice(0, 2) || '—'}
            </div>
            <div style="flex:1;">
              <div style="font-size:14px;font-weight:700;color:#5b9cf0;">${r.rider_name}</div>
              <div style="font-size:10px;color:var(--mut);">${r.total_trips} رحلة · ${r.total_orders} أوردر</div>
            </div>
            <div style="text-align:left;">
              <div style="font-size:10px;color:var(--mut);">المتبقي للتسوية</div>
              <div style="font-size:18px;font-weight:700;color:${rem > 0 ? '#e05555' : '#4caf7d'};">${Math.round(rem)} ج</div>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(4,1fr);border-bottom:1px solid var(--brd);">
            ${[
              ['وصّل',      r.delivered_orders,                    '#4caf7d'],
              ['حصّل منه',  Math.round(r.collected_amount) + ' ج', 'var(--gold)'],
              ['رجع كاشير', Math.round(r.cashier_amount) + ' ج',   '#a78bfa'],
              ['متبقي',     Math.round(rem) + ' ج',                rem > 0 ? '#e05555' : '#4caf7d'],
            ].map(([l, v, c]) => `
              <div style="padding:10px 8px;text-align:center;border-left:1px solid var(--brd);">
                <div style="font-size:9px;color:var(--mut);margin-bottom:3px;">${l}</div>
                <div style="font-size:15px;font-weight:700;color:${c};">${v}</div>
              </div>`).join('')}
          </div>

          ${r.cashier_amount > 0 ? `
          <div style="padding:8px 14px;background:rgba(167,139,250,0.05);border-bottom:1px solid var(--brd);font-size:11px;color:#a78bfa;">
            ⚠ ${Math.round(r.cashier_amount)} ج رجعوا للكاشير — بيتحسبوا في التسوية أوتوماتيك
          </div>` : ''}

          <div style="padding:11px 14px;display:flex;justify-content:flex-end;">
            <button onclick="dtSettle(${r.rider_id})" ${rem <= 0 ? 'disabled' : ''}
              style="background:${rem > 0 ? '#4caf7d' : 'var(--sur2)'};
              color:${rem > 0 ? '#071a0e' : 'var(--mut)'};
              border:1px solid ${rem > 0 ? '#4caf7d' : 'var(--brd)'};
              border-radius:6px;padding:9px 18px;
              cursor:${rem > 0 ? 'pointer' : 'not-allowed'};
              font-size:12px;font-family:inherit;font-weight:700;">
              ${rem > 0 ? 'تسوية ' + Math.round(rem) + ' ج ✓' : '✓ تم التسوية'}
            </button>
          </div>
        </div>`;
    }).join('');
  } catch (e) {
    el.innerHTML = `<div style="color:#e05555;padding:20px;">خطأ: ${e.message}</div>`;
  }
}

async function dtSettle(riderId) {
  try {
    await api(`/trips/settle/${riderId}`, 'POST', {});
    dtRenderSettle();
  } catch (e) { alert('خطأ: ' + e.message); }
}

// ─── BADGES ────────────────────────────────────────────────────────────────
function dtUpdBadges(active) {
  const ab = document.getElementById('abadge');
  if (active === undefined) active = TS.trips.length;
  if (ab) {
    ab.textContent      = active;
    ab.style.background = active > 0 ? 'rgba(224,85,85,0.12)' : 'rgba(123,127,148,0.1)';
    ab.style.color      = active > 0 ? '#e05555' : 'var(--mut)';
  }
}

// ─── HELPERS ───────────────────────────────────────────────────────────────
function dtFmtTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0');
}