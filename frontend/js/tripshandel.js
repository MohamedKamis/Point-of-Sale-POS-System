/* ═══════════════════════════════════════
   RIDERS MANAGEMENT — صفحة إدارة الدليفري
   - عرض كل الدليفري مع الدور
   - فلتر (كل / نشط / غير نشط)
   - تفعيل / تعطيل
   - الدور بيتحدث أوتوماتيك
═══════════════════════════════════════ */

// ─── State ─────────────────────────────────────────────
const RQ = {
  riders: [],
  filter: 'all',   // all | active | inactive
  search: ''
};

// ─── INIT ──────────────────────────────────────────────
async function rqInit() {
  await rqLoad();
}

async function rqLoad() {
  const el = document.getElementById('rq-list');
  if (el) el.innerHTML = '<div style="text-align:center;color:var(--mut);padding:30px;font-size:12px;">جاري التحميل...</div>';
  try {
    const data = await api('/riders/queue');
    RQ.riders = data.riders || [];
    rqRender();
  } catch (e) {
    // fallback
    try {
      const data = await api('/riders');
      RQ.riders = data.riders || [];
      rqRender();
    } catch (e2) {
      if (el) el.innerHTML = `<div style="color:#e05555;padding:20px;">خطأ: ${e2.message}</div>`;
    }
  }
}

// ─── RENDER ────────────────────────────────────────────
function rqRender() {
  const el = document.getElementById('rq-list');
  if (!el) return;

  // فلتر + بحث
  const list = RQ.riders.filter(r => {
    const matchStatus =
      RQ.filter === 'all' ||
      (RQ.filter === 'active'   && r.is_active) ||
      (RQ.filter === 'inactive' && !r.is_active);
    const matchSearch =
      !RQ.search ||
      r.name.includes(RQ.search) ||
      (r.phone || '').includes(RQ.search);
    return matchStatus && matchSearch;
  });

  // update counts
  const all      = RQ.riders.length;
  const active   = RQ.riders.filter(r => r.is_active).length;
  const inactive = RQ.riders.filter(r => !r.is_active).length;
  const cntEl    = document.getElementById('rq-counts');
  if (cntEl) cntEl.textContent = `الكل (${all}) · نشط (${active}) · غير نشط (${inactive})`;

  if (!list.length) {
    el.innerHTML = '<div style="text-align:center;color:var(--mut);padding:30px;font-size:12px;">لا يوجد دليفري</div>';
    return;
  }

  el.innerHTML = list.map(r => {
    const initials = (r.name || '').split(' ').map(w => w[0]).join('').slice(0, 2);
    const avatar   = r.photo_url
      ? `<img src="${r.photo_url}" style="width:40px;height:40px;border-radius:50%;object-fit:cover;flex-shrink:0;" />`
      : `<div style="width:40px;height:40px;border-radius:50%;background:rgba(91,156,240,0.15);
           color:#5b9cf0;display:flex;align-items:center;justify-content:center;
           font-size:14px;font-weight:700;flex-shrink:0;">${initials}</div>`;

    const queueBadge = r.queue_position != null
      ? `<div style="display:flex;align-items:center;gap:4px;">
           <div style="width:24px;height:24px;border-radius:50%;background:rgba(91,156,240,0.15);
             color:#5b9cf0;font-size:11px;font-weight:700;display:flex;align-items:center;
             justify-content:center;">${r.queue_position}</div>
           <span style="font-size:10px;color:var(--mut);">في الدور</span>
         </div>`
      : `<span style="font-size:10px;color:var(--mut);background:var(--sur2);
           border:1px solid var(--brd);border-radius:20px;padding:2px 8px;">بدون دور</span>`;

    const statusBadge = r.is_active
      ? `<span style="font-size:10px;font-weight:600;color:#4caf7d;background:rgba(76,175,125,0.1);
           border:1px solid rgba(76,175,125,0.25);border-radius:20px;padding:2px 8px;">نشط</span>`
      : `<span style="font-size:10px;font-weight:600;color:var(--mut);background:var(--sur2);
           border:1px solid var(--brd);border-radius:20px;padding:2px 8px;">غير نشط</span>`;

    const onTripBadge = r.on_trip
      ? `<span style="font-size:10px;font-weight:600;color:#f0a843;background:rgba(240,168,67,0.1);
           border:1px solid rgba(240,168,67,0.25);border-radius:20px;padding:2px 8px;">🚴 في رحلة</span>`
      : '';

    const vehicleIcon = { motorcycle: '🏍️', bicycle: '🚲', scooter: '🛵' }[r.vehicle_type] || '🚗';

    return `
      <div style="display:flex;align-items:center;gap:12px;padding:12px 14px;
        background:var(--sur);border:1px solid var(--brd);border-radius:8px;margin-bottom:8px;
        opacity:${r.is_active ? '1' : '0.65'};">

        ${avatar}

        <div style="flex:1;min-width:0;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
            <span style="font-size:13px;font-weight:700;">${r.name}</span>
            ${statusBadge}
            ${onTripBadge}
          </div>
          <div style="font-size:11px;color:var(--mut);">${vehicleIcon} · ${r.phone || '—'}</div>
        </div>

        <!-- الدور -->
        <div style="text-align:center;min-width:70px;">
          ${queueBadge}
        </div>

        <!-- أزرار -->
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button onclick="rqToggle(${r.id}, ${r.is_active})"
            title="${r.is_active ? 'تعطيل' : 'تفعيل'}"
            style="padding:6px 12px;border-radius:6px;font-size:11px;font-family:inherit;cursor:pointer;
            background:${r.is_active ? 'rgba(224,85,85,0.1)' : 'rgba(76,175,125,0.1)'};
            color:${r.is_active ? '#e05555' : '#4caf7d'};
            border:1px solid ${r.is_active ? 'rgba(224,85,85,0.3)' : 'rgba(76,175,125,0.3)'};">
            ${r.is_active ? '⛔ تعطيل' : '✅ تفعيل'}
          </button>
        </div>
      </div>`;
  }).join('');
}

// ─── FILTER ────────────────────────────────────────────
function rqSetFilter(f) {
  RQ.filter = f;
  ['all', 'active', 'inactive'].forEach(k => {
    const btn = document.getElementById('rqf-' + k);
    if (btn) btn.classList.toggle('on', k === f);
  });
  rqRender();
}

function rqSearch(v) {
  RQ.search = v;
  rqRender();
}

// ─── TOGGLE ACTIVE ─────────────────────────────────────
async function rqToggle(id, currentActive) {
  const label = currentActive ? 'تعطيل' : 'تفعيل';
  if (!confirm(`هل تريد ${label} هذا الدليفري؟`)) return;
  try {
    await api(`/riders/${id}/toggle`, 'PATCH');
    await rqLoad();
  } catch (e) {
    alert('خطأ: ' + e.message);
  }
}

// تصدير للاستخدام في HTML
window.rqInit   = rqInit;
window.rqLoad   = rqLoad;
window.rqRender = rqRender;
window.rqSetFilter = rqSetFilter;
window.rqSearch = rqSearch;
window.rqToggle = rqToggle;