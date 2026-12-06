import {appointmentSummary} from '/appointment-summary.mjs';
const view=document.querySelector('#view'),err=document.querySelector('#error');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
import {api} from '/student-service.mjs';
const me=await api('/api/me');
document.querySelector('#account').textContent=me.name;
document.querySelector('#signout').onclick=async()=>{await api('/api/logout',{});location.replace('/')};
const admin='/api/v1/companionship/appointments';
const state={pending:'等待老人确认',confirmed:'等待学生接单',rejected:'老人已拒绝',accepted:'已接单'};
const btn=(key,label)=>`<button data-action="${key}">${label}</button>`;
let current='',selected,filter='',status='';
async function showMatches(slot){
 const list=(await api('/api/available')).filter(o=>o.community===slot.community && o.date===slot.date && slot.start<=o.start && slot.end>=o.end);
 const dialog=document.createElement('dialog');
 dialog.style.cssText='width:min(90vw,480px);max-height:78vh;overflow:auto;border:1px solid #cad8cf;border-radius:16px;color:#233f39;padding:20px';
 dialog.setAttribute('aria-label','这段时间的老人预约');
 dialog.innerHTML='<h2>这段时间的老人预约</h2><p>'+esc(slot.date)+' · '+esc(slot.start)+'—'+esc(slot.end)+' · '+esc(slot.community)+'</p>'+
 (list.length?list.map(o=>'<article><strong>'+esc(o.start)+'—'+esc(o.end)+'</strong><p>'+esc(o.service)+' · '+esc(o.place)+'</p><button data-order="'+esc(o.id)+'">查看订单详情</button></article>').join(''):'<p>当前时段暂无可接预约</p>')+
 (list.length?'':'')+' <button value="close">关闭</button>';
 document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.onclick=e=>{if(e.target.tagName==='BUTTON'){dialog.close();if(e.target.dataset.order){openOrder(e.target.dataset.order).catch(report);return}if(e.target.value==='avail')page('avail').catch(report)}};
 dialog.showModal();
}
const motifs={
 reviews:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z"/>',
 next:'<path d="M4 19c4-1 7-3 8-8m-6 1 6-2 2 6"/><circle cx="16" cy="6" r="3"/>',
 avail:'<path d="M2 18h20M6 16a6 6 0 0 1 12 0M12 3v3M3 8l3 2m15-2-3 2"/>',
 slots:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 11h18m-14 5h4"/>',
 mine:'<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M9 5V3h6v2m-7 9 3 3 5-6"/>',
 guide:'<path d="M12 7C8 4 5 4 2 5v14c4-1 7 0 10 2 3-2 6-3 10-2V5c-3-1-6-1-10 2zm0 0v14"/>'
};
function motif(key){return '<span class="student-motif '+key+'" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+motifs[key]+'</svg></span>'}
function heading(key,title){return '<h2 class="student-heading">'+motif(key)+title+'</h2>'}
function studentReviews(orders){
 return orders.flatMap(o=>Object.entries(o.reviews||{}).map(([role,r])=>({...r,role,order:o.id,key:o.id+'-'+role})))
   .sort((a,b)=>b.at.localeCompare(a.at)||b.key.localeCompare(a.key));
}
const seenKey='companion-seen-reviews:'+me.username;
let seenReviews=new Set();
try{seenReviews=new Set(JSON.parse(localStorage.getItem(seenKey)||'[]'))}catch{}
function reviewPanel(rows,full){
 const n=rows.length;
 const score=n?(rows.reduce((sum,r)=>sum+r.stars,0)/n).toFixed(1):null;
 const unread=rows.filter(r=>!seenReviews.has(r.key)).length;
 const label=r=>r.role==='elder'?'老人':'代约家属';
 const summary='<section class="student-score">'+heading('reviews','我的服务星级')+
  '<p><b>'+(score?'★ '+score+' / 5':'暂无评分')+'</b>　'+n+' 条评价</p>'+
  (n?'<p>最近反馈 · '+label(rows[0])+'给了 '+rows[0].stars+' 星</p>':'')+
  (full?'':btn('reviews',unread?'查看 '+unread+' 条新评价':'查看全部评价'))+'</section>';
 if(!full)return summary;
 return summary+rows.map(r=>'<article><strong>'+label(r)+'评价 · '+r.stars+' 星</strong>'+
   (r.tags.length?'<p>'+r.tags.map(esc).join(' · ')+'</p>':'')+
   (r.comment?'<p>'+esc(r.comment)+'</p>':'')+'<small>'+esc(r.at)+' · 订单 '+esc(r.order)+'</small></article>').join('');
}
async function page(tab,slotDraft=null){
 current=tab;err.textContent='';view.textContent='正在读取…';
 if(me.role==='admin'){
 const q=new URLSearchParams({orderNo:filter,status});const result=await api(admin+'?'+q);
 view.innerHTML='<h1>陪伴预约</h1><form id="search"><label>订单号<input name="orderNo" value="'+esc(filter)+'"></label><label>预约状态<select name="status"><option value="">全部状态</option>'+Object.entries(state).map(([k,v])=>`<option value="${k}" ${k===status?'selected':''}>${v}</option>`).join('')+'</select></label><button>查询预约</button></form>'+result.items.map(o=>`<article data-id="${esc(o.orderNo)}"><strong>${esc(state[o.statusKey]||o.statusLabel)}</strong><h2>${esc(o.serviceName)}</h2><p>${esc(o.community)} · ${esc(o.startAt)} 至 ${esc(o.endAt)}</p><p>老人 ${esc(o.elderlyDisplayName)} · 接单学生 ${esc(o.studentDisplayName||'暂无')}</p><small>订单号 ${esc(o.orderNo)}</small>${btn('detail','查看详情')}</article>`).join('');

 view.querySelector('form').onsubmit=e=>{e.preventDefault();filter=e.target.orderNo.value;status=e.target.status.value;page('admin').catch(report)};return;
 }
 const sections=[['avail','今天需要陪伴'],['slots','我的空闲时间'],['mine','我已接的预约'],['reviews','收到的评价']];
 const nav='<h1>学生服务台</h1><nav class="student-nav" aria-label="学生服务栏目">'+
  sections.map(([key,label])=>'<button data-action="'+key+'"'+(key===tab?' aria-current="page"':'')+'>'+motif(key)+'<span>'+label+'</span></button>').join('')+'</nav>';
 if(tab==='reviews'){
  const rows=studentReviews(await api('/api/orders'));
  view.innerHTML=nav+reviewPanel(rows,true);
  seenReviews=new Set(rows.map(r=>r.key));
  try{localStorage.setItem(seenKey,JSON.stringify([...seenReviews]))}catch{}
  return;
 }
 if(tab==='slots'){
 const slots=await api('/api/slots');const s=slotDraft||slots[0]||{date:'2026-12-05',start:'14:00',end:'16:00',community:'测试社区'};
 view.innerHTML=nav+heading('slots','我的空闲时间')+'<form>'+[['community','服务社区','text'],['date','日期','date'],['start','开始时间','time'],['end','结束时间','time']].map(([k,l,t])=>`<label>${l}<input required type="${t}" name="${k}" value="${esc(s[k])}"></label>`).join('')+'<button class="primary">保存空闲时间</button></form>'+slots.map((s,i)=>`<p>${esc(s.date)} · ${esc(s.start)}—${esc(s.end)} · ${esc(s.community)} <button data-slot-index="${i}">查看匹配预约</button></p>`).join('');
 view.querySelectorAll('[data-slot-index]').forEach(button=>button.onclick=()=>showMatches(slots[Number(button.dataset.slotIndex)]).catch(report));
 view.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector('button');b.disabled=true;try{const slot=Object.fromEntries(new FormData(f));await api('/api/slots',slot);await page('slots');err.textContent='空闲时间已保存';await showMatches(slot)}catch(ex){report(ex)}finally{b.disabled=false}};return;
 }
 const list=await api(tab==='avail'?'/api/nearby':'/api/orders');
 let upcoming='',schedule='',scorePanel='';
 if(tab==='avail'){
  const [mine,slots,available]=await Promise.all(['/api/orders','/api/slots','/api/available'].map(path=>api(path)));
  scorePanel=reviewPanel(studentReviews(mine),false);
  const next=mine.filter(o=>o.status==='accepted' && Date.parse(o.date+'T'+o.start+':00+08:00')>=Date.now()).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))[0];
  if(next){
   const when=new Date(next.date+'T'+next.start+':00+08:00');
   const dayFormat=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',weekday:'long'});
   const sameDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date())===next.date;
   const day=sameDay?'今天':dayFormat.format(when);
   upcoming='<article class="student-next">'+heading('next','我的下一次服务')+
     '<p class="visit-time">'+esc(day)+' '+esc(next.start)+'—'+esc(next.end)+'</p>'+
     '<p class="visit-place">'+esc(next.place)+'</p><p>'+esc(next.recipientName||next.recipient)+' · '+esc(next.service)+'</p>'+
     '<a href="/chat/'+encodeURIComponent(next.id)+'">联系老人</a></article>';
  }
  const slot=slots.filter(s=>Date.parse(s.date+'T'+s.end+':00+08:00')>Date.now()).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))[0];
  schedule=heading('slots','我的空闲与匹配')+(slot?'<p>'+esc(slot.date)+' · '+esc(slot.start)+'—'+esc(slot.end)+' · '+available.filter(o=>o.date===slot.date&&o.community===slot.community&&slot.start<=o.start&&slot.end>=o.end).length+' 笔匹配预约</p>':'<p>尚未登记接下来的空闲时段。</p>')+btn('slots','查看空闲时间');
 }
 view.innerHTML=nav+upcoming+scorePanel+heading(tab,tab==='avail'?'今天需要陪伴':'我已接的预约')+list.map(o=>`<article data-id="${esc(o.id)}"><strong>${tab==='avail'?'当天陪伴':esc(o.statusLabel||'已接单')}</strong><h2>${esc(o.service)}</h2><p>${esc(o.community)} · ${esc(o.place)}</p><p>${esc(appointmentSummary(o))}</p><small>订单号 ${esc(o.id)}</small>${tab==='mine'&&o.closure?.feedback?'<p>老人反馈：'+esc(o.closure.feedback)+'</p>':''}${tab==='mine'&&o.status==='accepted'&&!o.closure?.submittedAt&&Date.parse(o.date+'T'+o.start+':00+08:00')<=Date.now()?btn('end-service','本次陪伴已结束'):''}${tab==='mine'?Object.entries(o.reviews||{}).map(([role,r])=>'<p><b>'+(role==='elder'?'老人评价':'代约家属评价')+' · '+Number(r.stars)+' 星</b><br>'+r.tags.map(esc).join(' · ')+' '+esc(r.comment)+'</p>').join(''):''}${o.closure?.completedAt?'<p>完成时间 · '+esc(o.closure.completedAt)+'</p>':''}${tab==='avail'?btn('claim','查看订单详情'):o.status==='accepted'?'<a href="/chat/'+encodeURIComponent(o.id)+'">联系老人</a>':''}</article>`).join('')+(!list.length?(tab==='avail'?'<p>当前没有当天陪伴需求，可到「我的空闲时间」查看预约匹配</p>':'<p>还没有已接预约</p>'):'')+schedule;
}
async function openOrder(id,source='slot'){
 const o=(await api(source==='nearby'?'/api/nearby':'/api/available')).find(item=>item.id===id);
 if(!o){await page('avail');err.textContent='该订单已更新或不再符合接单条件。';return}
 selected=o;
 const day=new Date(o.date+'T12:00:00').toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'long'});
 view.innerHTML='<h1>订单详情</h1><article data-id="'+esc(o.id)+'"><strong>'+esc(o.statusLabel||state[o.status])+'</strong><h2>'+esc(o.service)+'</h2><p>'+esc(appointmentSummary(o))+'</p><p>服务地点 · '+esc(o.community)+' · '+esc(o.place)+'</p><small>订单号 '+esc(o.id)+'</small><div class="actions" data-source="'+source+'" data-id="'+esc(o.id)+'">'+(o.bookingType==='today'?'<label>预计到达时间（北京时间，可调整）<input type="time" id="arrival" required value="'+esc(o.latestStart.slice(11,16))+'" max="'+esc(o.latestStart.slice(11,16))+'"></label><p id="endPreview"></p>'+btn('confirm','确认时间并接单'):o.canClaim?btn('confirm','确认接单'):'<p>已登记的空闲时间未覆盖这次预约的完整时段。</p>'+btn('registerSlot','登记这个时段'))+btn('avail','暂不接单，返回列表')+'</div></article>';
 const input=document.querySelector('#arrival');
 if(input)input.oninput=()=>{const minutes=input.valueAsNumber/60000+Number(o.duration);document.querySelector('#endPreview').textContent=input.value?'预计结束 '+String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0'):''};
 if(input)input.oninput();
}
async function refreshOpenOrder(){
 const actions=view.querySelector('.actions[data-source]');
 if(!actions || document.hidden || actions.querySelector('button:disabled'))return;
 const id=actions.dataset.id;
 const list=await api(actions.dataset.source==='nearby'?'/api/nearby':'/api/available');
 if(!actions.isConnected || list.some(o=>o.id===id))return;
 const mine=(await api('/api/orders')).some(o=>o.id===id);
 if(!actions.isConnected)return;
 await page(mine?'mine':'avail');
 view.insertAdjacentHTML('afterbegin','<p role="status">'+(mine?'你已接下这笔预约。':'这笔预约已被接走或不再可接，列表已更新。')+'</p>');
}
window.addEventListener('focus',()=>refreshOpenOrder().catch(report));
setInterval(()=>refreshOpenOrder().catch(report),10000);
function report(e){
 if(view.textContent==='正在读取…')view.innerHTML='<p>未能加载此页。</p>'+btn(current||'avail','重新加载');
 err.textContent=e.message;
}
view.onclick=async e=>{const b=e.target.closest('[data-action]')||e.target.closest('article[data-id]')?.querySelector('[data-action="claim"]');if(!b)return;b.disabled=true;const action=b.dataset.action;
 try{if(action==='detail'){const o=await api(admin+'/'+encodeURIComponent(b.parentElement.dataset.id));view.innerHTML='<h1>预约详情</h1><article>'+[['订单号',o.orderNo],['当前状态',state[o.statusKey]],['发起人',o.initiator.displayName],['老人',o.elderlyDisplayName],['确认结果',o.elder.confirmed==null?'待确认':o.elder.confirmed?'已确认':'已拒绝'],['老人处理时间',o.elder.confirmedAt],['接单学生',o.studentDisplayName],['接单时间',o.student.acceptedAt]].map(([k,v])=>`<p>${k} · ${esc(v||'暂无')}</p>`).join('')+'</article>'+btn('admin','返回列表')}
 else if(action==='end-service'){
  if(!window.confirm('确认本次陪伴已结束？提交后将由老人确认。'))return;
  await api('/api/orders/'+b.closest('[data-id]').dataset.id+'/closure',{action:'submit'});
  await page('mine');
 }
 else if(action==='claim')await openOrder(b.closest('[data-id]').dataset.id,'nearby');
 else if(action==='registerSlot')await page('slots',selected);
 else if(action==='confirm'){const arrival=document.querySelector('#arrival');if(arrival && !arrival.reportValidity())return;try{await api('/api/orders/'+b.parentElement.dataset.id+'/claim',arrival?{arrival:arrival.value}:{});await page('mine');view.insertAdjacentHTML('afterbegin','<p role="status"><strong>接单成功</strong> · 订单 '+esc(b.parentElement.dataset.id)+'</p>');window.scrollTo(0,0)}catch(ex){await page('avail');report(ex)}}
 else await page(action)}catch(ex){report(ex)}finally{b.disabled=false}};
await page(me.role==='admin'?'admin':'avail').catch(report);