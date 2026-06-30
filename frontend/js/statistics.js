let statsPayChart = null, statsTypeChart = null, statsHourChart = null;

function selectStatistics() {
  document.getElementById('stats-overlay').style.display = 'block';
  document.body.style.overflow = 'hidden';
}

function closeStats() {
  document.getElementById('stats-overlay').style.display = 'none';
  document.body.style.overflow = '';
  destroyStatsCharts(); // ← ضيف السطر ده
}

document.addEventListener('keydown', e => { if (e.key === 'Escape') closeStats(); });

function resetStatsFilters() {
  ['sf-date','sf-shift','sf-staff','sf-drawer','sf-order'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('sf-type').value = '';
  document.getElementById('stats-url').innerHTML = '';
  document.getElementById('stats-results').innerHTML = '<p style="text-align:center;color:#aaa;font-size:13px;padding:40px 0">اختر فلتر واضغط بحث</p>';
  destroyStatsCharts();
}

function destroyStatsCharts() {
  [statsPayChart, statsTypeChart, statsHourChart].forEach(c => { if (c) c.destroy(); });
  statsPayChart = statsTypeChart = statsHourChart = null;
}

async function loadStats() {
  const parts = [];
  const date    = document.getElementById('sf-date').value;
  const shiftId = document.getElementById('sf-shift').value.trim();
  const staffId = document.getElementById('sf-staff').value.trim();
  const drawer  = document.getElementById('sf-drawer').value.trim();
  const type    = document.getElementById('sf-type').value;
  const order   = document.getElementById('sf-order').value.trim();

  if (date)    parts.push('date='    + date);
  if (shiftId) parts.push('shiftId=' + shiftId);
  if (staffId) parts.push('staffId=' + staffId);
  if (drawer)  parts.push('drawerId='+ drawer);
  if (type)    parts.push('type='    + type);
  if (order)   parts.push('orderNumber=' + encodeURIComponent(order));

  const qs = parts.join('&');
if (!qs) {
    document.getElementById('stats-results').innerHTML = '<p style="text-align:center;color:#aaa;font-size:13px;padding:40px 0">اختر فلتر واحد على الأقل</p>';
    return;
  }
  document.getElementById('stats-url').innerHTML = qs
    ? `<code style="font-size:11px;color:#888;background:#f5f5f5;padding:3px 8px;border-radius:6px">GET /api/statistics${qs ? '?' + qs : ''}</code>`
    : '';

  document.getElementById('stats-results').innerHTML = '<p style="text-align:center;color:#aaa;font-size:13px;padding:40px 0">جارٍ التحميل...</p>';
  destroyStatsCharts();

  try {
    const data = await api('/statistics' + (qs ? '?' + qs : ''));
    renderStats(data);
  } catch (err) {
    document.getElementById('stats-results').innerHTML = `<p style="text-align:center;color:red;font-size:13px;padding:24px">${err.message}</p>`;
  }
}

function renderStats(data) {
  const s = data.summary;
  const fmt = n => parseFloat(n).toLocaleString('ar-EG', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const pct = (a, b) => b > 0 ? Math.round(a / b * 100) + '%' : '0%';
  const maxRev = Math.max(...(data.staffBreakdown || []).map(x => parseFloat(x.revenue) || 0), 1);
 
  const typeLabel = t => t === 'delivery' ? 'توصيل' : t === 'pickup' ? 'استلام' : 'صالة';
  const typeBadgeStyle = t => t === 'delivery'
    ? 'background:#1e1a3a;color:#a89ef5'
    : t === 'pickup'
    ? 'background:#0d1f35;color:#60a5fa'
    : 'background:#2d1f0a;color:#fbbf24';
  const methodLabel = m => m === 'cash' ? 'كاش' : m === 'card' ? 'كارت' : m === 'online' ? 'أونلاين' : 'هدية';
 
  document.getElementById('stats-results').innerHTML = `
 
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin-bottom:16px">
      ${[
        ['إجمالي الأوردرات', s.totalOrders,                                              'أوردر',                                    '#242424', '#e0e0e0'],
        ['الإيراد الكلي',    fmt(s.totalRevenue),                                        'جنيه',                                     '#0d2a1a', '#4ade80'],
        ['متوسط الأوردر',    fmt(Math.round(parseFloat(s.avgOrderValue))),               'جنيه',                                     '#0d1f35', '#60a5fa'],
        ['مدفوعة',           s.paidOrders,                                               pct(s.paidOrders, s.totalOrders),           '#0d2a1a', '#4ade80'],
        ['غير مدفوعة',       s.unpaidOrders,                                             pct(s.unpaidOrders, s.totalOrders),         '#2d0f0f', '#f87171'],
        ['الخصومات',         fmt(s.totalDiscounts),                                      'جنيه',                                     '#2d1f0a', '#fbbf24'],
        ['رسوم التوصيل',     fmt(s.totalDeliveryFees),                                   'جنيه',                                     '#242424', '#e0e0e0'],
        ['هدايا / ملغية',    `${s.giftOrders} / ${s.cancelledOrders}`,                  'أوردر',                                    '#242424', '#e0e0e0'],
      ].map(([label, value, sub, bg, color]) => `
        <div style="background:${bg};border-radius:8px;padding:10px 12px;border:0.5px solid #2d2d2d">
          <div style="font-size:11px;color:#666;margin-bottom:2px">${label}</div>
          <div style="font-size:20px;font-weight:500;color:${color}">${value}</div>
          <div style="font-size:11px;color:#555">${sub}</div>
        </div>`).join('')}
    </div>
 
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:16px">
      <div style="background:#242424;border-radius:8px;padding:12px;border:0.5px solid #2d2d2d">
        <div style="font-size:11px;font-weight:500;color:#777;margin-bottom:6px">طرق الدفع</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px">
          <span style="font-size:11px;color:#aaa;display:flex;align-items:center;gap:3px"><span style="width:9px;height:9px;border-radius:2px;background:#1D9E75;display:inline-block"></span>كاش ${fmt(s.paymentBreakdown.cash)} ج</span>
          <span style="font-size:11px;color:#aaa;display:flex;align-items:center;gap:3px"><span style="width:9px;height:9px;border-radius:2px;background:#378ADD;display:inline-block"></span>كارت ${fmt(s.paymentBreakdown.card)} ج</span>
          <span style="font-size:11px;color:#aaa;display:flex;align-items:center;gap:3px"><span style="width:9px;height:9px;border-radius:2px;background:#BA7517;display:inline-block"></span>أونلاين ${fmt(s.paymentBreakdown.online)} ج</span>
        </div>
        <div style="position:relative;height:150px"><canvas id="sPayChart" role="img" aria-label="طرق الدفع"></canvas></div>
      </div>
      <div style="background:#242424;border-radius:8px;padding:12px;border:0.5px solid #2d2d2d">
        <div style="font-size:11px;font-weight:500;color:#777;margin-bottom:6px">أنواع الأوردرات</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px">
          <span style="font-size:11px;color:#aaa;display:flex;align-items:center;gap:3px"><span style="width:9px;height:9px;border-radius:2px;background:#534AB7;display:inline-block"></span>توصيل ${s.typeBreakdown.delivery}</span>
          <span style="font-size:11px;color:#aaa;display:flex;align-items:center;gap:3px"><span style="width:9px;height:9px;border-radius:2px;background:#D85A30;display:inline-block"></span>استلام ${s.typeBreakdown.pickup}</span>
          <span style="font-size:11px;color:#aaa;display:flex;align-items:center;gap:3px"><span style="width:9px;height:9px;border-radius:2px;background:#D4537E;display:inline-block"></span>صالة ${s.typeBreakdown.dineIn}</span>
        </div>
        <div style="position:relative;height:150px"><canvas id="sTypeChart" role="img" aria-label="أنواع الأوردرات"></canvas></div>
      </div>
    </div>
 
    <div style="background:#242424;border-radius:8px;padding:12px;margin-bottom:16px;border:0.5px solid #2d2d2d">
      <div style="font-size:11px;font-weight:500;color:#777;margin-bottom:6px">توزيع الأوردرات بالساعة</div>
      <div style="position:relative;height:140px"><canvas id="sHourChart" role="img" aria-label="أوردرات بالساعة"></canvas></div>
    </div>
 
    ${data.staffBreakdown && data.staffBreakdown.length > 0 ? `
    <div style="margin-bottom:16px">
      <div style="font-size:12px;font-weight:500;color:#777;margin-bottom:8px">تقرير الكاشيرين</div>
      <table style="width:100%;border-collapse:collapse;font-size:12px;table-layout:fixed">
        <thead>
          <tr>
            <th style="text-align:right;padding:6px 8px;border-bottom:0.5px solid #2d2d2d;font-weight:500;color:#666;font-size:11px">الكاشير</th>
            <th style="text-align:right;padding:6px 8px;border-bottom:0.5px solid #2d2d2d;font-weight:500;color:#666;font-size:11px">الأوردرات</th>
            <th style="text-align:right;padding:6px 8px;border-bottom:0.5px solid #2d2d2d;font-weight:500;color:#666;font-size:11px">الإيراد</th>
            <th style="text-align:right;padding:6px 8px;border-bottom:0.5px solid #2d2d2d;font-weight:500;color:#666;font-size:11px">النسبة</th>
          </tr>
        </thead>
        <tbody>
          ${data.staffBreakdown.map(r => `
          <tr>
            <td style="padding:6px 8px;border-bottom:0.5px solid #222;color:#ccc">#${r.staffId}</td>
            <td style="padding:6px 8px;border-bottom:0.5px solid #222;color:#ccc">${r.ordersCount}</td>
            <td style="padding:6px 8px;border-bottom:0.5px solid #222;color:#ccc">${fmt(r.revenue)} ج</td>
            <td style="padding:6px 8px;border-bottom:0.5px solid #222">
              <div style="background:#333;border-radius:4px;height:5px;overflow:hidden">
                <div style="width:${Math.round(parseFloat(r.revenue)/maxRev*100)}%;height:5px;background:#534AB7;border-radius:4px"></div>
              </div>
              <span style="font-size:10px;color:#555">${Math.round(parseFloat(r.revenue)/maxRev*100)}%</span>
            </td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>` : ''}
 
    <div>
      <div style="font-size:12px;font-weight:500;color:#777;margin-bottom:8px">الأوردرات (${data.orders.length})</div>
      <div style="overflow-x:auto">
        <table style="width:100%;border-collapse:collapse;font-size:12px;table-layout:fixed">
          <thead>
            <tr>
              <th style="text-align:right;padding:7px 8px;border-bottom:0.5px solid #2d2d2d;font-weight:500;color:#666;font-size:11px;width:32%">رقم الأوردر</th>
              <th style="text-align:right;padding:7px 8px;border-bottom:0.5px solid #2d2d2d;font-weight:500;color:#666;font-size:11px;width:18%">العميل</th>
              <th style="text-align:right;padding:7px 8px;border-bottom:0.5px solid #2d2d2d;font-weight:500;color:#666;font-size:11px;width:12%">النوع</th>
              <th style="text-align:right;padding:7px 8px;border-bottom:0.5px solid #2d2d2d;font-weight:500;color:#666;font-size:11px;width:12%">المبلغ</th>
              <th style="text-align:right;padding:7px 8px;border-bottom:0.5px solid #2d2d2d;font-weight:500;color:#666;font-size:11px;width:12%">الدفع</th>
              <th style="text-align:right;padding:7px 8px;border-bottom:0.5px solid #2d2d2d;font-weight:500;color:#666;font-size:11px;width:14%">الحالة</th>
            </tr>
          </thead>
          <tbody>
            ${data.orders.map(o => `
            <tr onmouseover="this.style.background='#222'" onmouseout="this.style.background=''">
              <td style="padding:7px 8px;border-bottom:0.5px solid #222;font-family:monospace;font-size:11px;color:#aaa;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${o.orderNumber}</td>
              <td style="padding:7px 8px;border-bottom:0.5px solid #222;color:#ccc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${o.customer?.name || '-'}</td>
              <td style="padding:7px 8px;border-bottom:0.5px solid #222"><span style="display:inline-block;padding:2px 7px;border-radius:20px;font-size:10px;font-weight:500;${typeBadgeStyle(o.type)}">${typeLabel(o.type)}</span></td>
              <td style="padding:7px 8px;border-bottom:0.5px solid #222;color:#ccc">${fmt(o.totalAmount)} ج</td>
              <td style="padding:7px 8px;border-bottom:0.5px solid #222;font-size:11px;color:#aaa">${methodLabel(o.paymentMethod)}</td>
              <td style="padding:7px 8px;border-bottom:0.5px solid #222">
                <span style="display:inline-block;padding:2px 7px;border-radius:20px;font-size:10px;font-weight:500;${
                  o.status === 'cancelled'
                    ? 'background:#1e1e1e;color:#666'
                    : o.isPaid
                    ? 'background:#0d2a1a;color:#4ade80'
                    : 'background:#2d0f0f;color:#f87171'
                }">
                  ${o.isPaid ? 'مدفوع' : o.status === 'cancelled' ? 'ملغي' : 'غير مدفوع'}
                </span>
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
 
  statsPayChart = new Chart(document.getElementById('sPayChart'), {
    type: 'doughnut',
    data: {
      labels: ['كاش', 'كارت', 'أونلاين'],
      datasets: [{ data: [parseFloat(s.paymentBreakdown.cash), parseFloat(s.paymentBreakdown.card), parseFloat(s.paymentBreakdown.online)], backgroundColor: ['#1D9E75','#378ADD','#BA7517'], borderWidth: 0 }]
    },
    options: { responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { display: false } } }
  });
 
  statsTypeChart = new Chart(document.getElementById('sTypeChart'), {
    type: 'doughnut',
    data: {
      labels: ['توصيل', 'استلام', 'صالة'],
      datasets: [{ data: [s.typeBreakdown.delivery, s.typeBreakdown.pickup, s.typeBreakdown.dineIn], backgroundColor: ['#534AB7','#D85A30','#D4537E'], borderWidth: 0 }]
    },
    options: { responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { display: false } } }
  });
 
  const hd = data.hourlyBreakdown || [];
  statsHourChart = new Chart(document.getElementById('sHourChart'), {
    type: 'bar',
    data: {
      labels: hd.map(h => h.hour + ':00'),
      datasets: [{ data: hd.map(h => h.ordersCount), backgroundColor: '#534AB7', borderRadius: 3, borderSkipped: false }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { font: { size: 10 }, color: '#666', maxRotation: 45, autoSkip: false }, grid: { display: false } },
        y: { ticks: { font: { size: 10 }, color: '#666' }, grid: { color: 'rgba(255,255,255,0.05)' } }
      }
    }
  });
}