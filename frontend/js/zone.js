
let zones = [
  {id:1, name:'المعادي', desc:'من دائري المعادي حتى كورنيش النيل', price:25, eta:'20-30 دقيقة', minOrder:50, nightPrice:35, maxOrders:null, active:true},
  {id:2, name:'مدينة نصر', desc:'الحي العاشر، السادس، مترو الكلية الحربية', price:30, eta:'30-45 دقيقة', minOrder:60, nightPrice:40, maxOrders:5, active:true},
  {id:3, name:'حلوان', desc:'شارع الملك فيصل حتى حلوان', price:45, eta:'45-60 دقيقة', minOrder:80, nightPrice:null, maxOrders:null, active:false},
];
let editId = null;
let statusFilter = 'all';
let searchQ = '';

function updateStats(){
  const active = zones.filter(z=>z.active).length;
  document.getElementById('stat-total').textContent = zones.length;
  document.getElementById('stat-active').textContent = active;
  document.getElementById('stat-inactive').textContent = zones.length - active;
}

function renderZones(){
  let list = zones.filter(z=>{
    const matchSearch = z.name.includes(searchQ) || z.desc.includes(searchQ);
    const matchStatus = statusFilter==='all' || (statusFilter==='active'&&z.active) || (statusFilter==='inactive'&&!z.active);
    return matchSearch && matchStatus;
  });
  const body = document.getElementById('zones-body');
  if(!list.length){
    body.innerHTML = '<tr><td colspan="6" class="empty">لا توجد مناطق مطابقة</td></tr>';
    return;
  }
  body.innerHTML = list.map(z=>`
    <tr>
      <td style="font-weight:500;">${z.name}</td>
      <td style="color:var(--color-text-secondary);font-size:12px;max-width:200px;">${z.desc}</td>
      <td style="font-weight:500;color:#0F6E56;">${z.price} ج.م</td>
      <td style="font-size:12px;color:var(--color-text-secondary);">${z.eta||'—'}</td>
      <td><span class="badge ${z.active?'badge-on':'badge-off'}">
        <span style="width:6px;height:6px;border-radius:50%;background:${z.active?'#1D9E75':'#888780'};display:inline-block;"></span>
        ${z.active?'نشط':'معطل'}
      </span></td>
      <td>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-sm" onclick="zEdit(${z.id})" title="تعديل">✏️</button>
          <button class="btn btn-sm btn-danger" onclick="zToggle(${z.id})" title="${z.active?'تعطيل':'تفعيل'}">${z.active?'⏸':'▶'}</button>
          <button class="btn btn-sm btn-danger" onclick="zDelete(${z.id})" title="حذف">🗑</button>
        </div>
      </td>
    </tr>
  `).join('');
  updateStats();
}

function filterZones(q){ searchQ=q; renderZones(); }
function filterZoneStatus(s){
  statusFilter=s;
  ['all','active','inactive'].forEach(x=>{
    document.getElementById('zfil-'+x).className='btn btn-sm'+(x===s?' btn-primary':'');
  });
  renderZones();
}

function switchZoneTab(t){
  document.getElementById('zpanel-list').style.display = t==='list'?'block':'none';
  document.getElementById('zpanel-add').style.display = t==='add'?'block':'none';
  document.getElementById('ztab-list').className='modal-tab'+(t==='list'?' active':'');
  document.getElementById('ztab-add').className='modal-tab'+(t==='add'?' active':'');
}

function zEdit(id){
  const z = zones.find(x=>x.id===id);
  if(!z) return;
  editId = id;
  document.getElementById('zone-form-title').textContent = 'تعديل منطقة: '+z.name;
  document.getElementById('z-name').value = z.name;
  document.getElementById('z-price').value = z.price;
  document.getElementById('z-eta').value = z.eta||'';
  document.getElementById('z-min-order').value = z.minOrder||'';
  document.getElementById('z-desc').value = z.desc;
  document.getElementById('z-night-price').value = z.nightPrice||'';
  document.getElementById('z-max-orders').value = z.maxOrders||'';
  document.getElementById('z-active').checked = z.active;
  zUpdateStatus(document.getElementById('z-active'));
  switchZoneTab('add');
}

function zToggle(id){
  const z = zones.find(x=>x.id===id);
  if(z){ z.active = !z.active; renderZones(); }
}

function zDelete(id){
  if(confirm('هل تريد حذف هذه المنطقة؟')){
    zones = zones.filter(x=>x.id!==id);
    renderZones();
  }
}

function zUpdateStatus(cb){
  const on = cb.checked;
  document.getElementById('zstatus-badge').className = 'badge '+(on?'badge-on':'badge-off');
  document.getElementById('zstatus-dot').style.background = on?'#1D9E75':'#888780';
  document.getElementById('zstatus-text').textContent = on?'نشط':'معطل';
  const knob = document.getElementById('z-knob');
  knob.style.transform = on?'translateX(-18px)':'';
}

function zResetForm(){
  editId = null;
  document.getElementById('zone-form-title').textContent = 'إضافة منطقة جديدة';
  ['z-name','z-price','z-eta','z-min-order','z-desc','z-night-price','z-max-orders'].forEach(id=>{
    const el = document.getElementById(id);
    if(el) el.value='';
  });
  document.getElementById('z-active').checked = true;
  zUpdateStatus(document.getElementById('z-active'));
  switchZoneTab('list');
}

function zSubmitForm(){
  const name = document.getElementById('z-name').value.trim();
  const price = parseFloat(document.getElementById('z-price').value);
  if(!name){ alert('اسم المنطقة مطلوب'); return; }
  if(isNaN(price)||price<0){ alert('سعر التوصيل مطلوب وصحيح'); return; }
  const data = {
    name, price,
    eta: document.getElementById('z-eta').value,
    minOrder: parseFloat(document.getElementById('z-min-order').value)||0,
    desc: document.getElementById('z-desc').value.trim(),
    nightPrice: parseFloat(document.getElementById('z-night-price').value)||null,
    maxOrders: parseInt(document.getElementById('z-max-orders').value)||null,
    active: document.getElementById('z-active').checked,
  };
  if(editId){
    const idx = zones.findIndex(x=>x.id===editId);
    if(idx>-1) zones[idx] = {...zones[idx],...data};
  } else {
    data.id = Date.now();
    zones.push(data);
  }
  zResetForm();
  renderZones();
}

renderZones();
updateStats();
// ✅ إضافة click handler يدوي
// ✅ يحرك الـ toggle + يحدث الحالة
document.querySelector('.toggle-switch').addEventListener('click', function(e) {
  e.stopPropagation(); // ⛔ يمنع إغلاق الـ panel
  
  const checkbox = this.querySelector('input');
  const knob = document.getElementById('z-knob');
  const track = this.querySelector('.toggle-track');
  
  // 🔄 تبديل الحالة
  checkbox.checked = !checkbox.checked;
  
  // 🎯 تحريك الـ knob
  if (checkbox.checked) {
    knob.style.right = '2px';
    track.style.background = '#22c55e';
  } else {
    knob.style.right = '5px';
    track.style.background = '#2a2a2a';
  }
  
  // 💾 حفظ الحالة (بدون إغلاق الـ panel)
  updateZoneStatus(checkbox.checked);
});

// ✅ دالة حفظ الحالة (بدون إغلاق)
function updateZoneStatus(isActive) {
  console.log('Zone status:', isActive ? 'Active' : 'Inactive');
  // هنا كود حفظ الحالة بدون switchZoneTab()
}