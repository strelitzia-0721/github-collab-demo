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
async function page(tab){
 current=tab;err.textContent='';view.textContent='正在读取…';
 if(me.role==='admin'){
 const q=new URLSearchParams({orderNo:filter,status});const result=await api(admin+'?'+q);
 view.innerHTML='<h1>陪伴预约</h1><form id="search"><label>订单号<input name="orderNo" value="'+esc(filter)+'"></label><label>预约状态<select name="status"><option value="">全部状态</option>'+Object.entries(state).map(([k,v])=>`<option value="${k}" ${k===status?'selected':''}>${v}</option>`).join('')+'</select></label><button>查询预约</button></form>'+result.items.map(o=>`<article data-id="${esc(o.orderNo)}"><strong>${esc(state[o.statusKey]||o.statusLabel)}</strong><h2>${esc(o.serviceName)}</h2><p>${esc(o.community)} · ${esc(o.startAt)} 至 ${esc(o.endAt)}</p><p>老人 ${esc(o.elderlyDisplayName)} · 接单学生 ${esc(o.studentDisplayName||'暂无')}</p><small>订单号 ${esc(o.orderNo)}</small>${btn('detail','查看详情')}</article>`).join('');
 view.querySelector('form').onsubmit=e=>{e.preventDefault();filter=e.target.orderNo.value;status=e.target.status.value;page('admin').catch(report)};return;
 }
 const nav='<h1>学生服务台</h1><nav>'+btn('slots','我的空闲时间')+btn('avail','首页推荐')+btn('mine','我已接的预约')+'</nav>';
 if(tab==='slots'){
 const slots=await api('/api/slots');const s=slots[0]||{date:'2026-12-05',start:'14:00',end:'16:00',community:'测试社区'};
 view.innerHTML=nav+'<h2>我的空闲时间</h2><form>'+[['community','服务社区','text'],['date','日期','date'],['start','开始时间','time'],['end','结束时间','time']].map(([k,l,t])=>`<label>${l}<input required type="${t}" name="${k}" value="${esc(s[k])}"></label>`).join('')+'<button class="primary">保存空闲时间</button></form>'+slots.map(s=>`<p>${esc(s.date)} · ${esc(s.start)}—${esc(s.end)} · ${esc(s.community)}</p>`).join('');
 view.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector('button');b.disabled=true;try{const slot=Object.fromEntries(new FormData(f));await api('/api/slots',slot);await page('slots');err.textContent='空闲时间已保存';await showMatches(slot)}catch(ex){report(ex)}finally{b.disabled=false}};return;
 }
 const list=await api(tab==='avail'?'/api/nearby':'/api/orders');
 view.innerHTML=nav+'<h2>'+(tab==='avail'?'附近可接订单':'我已接的预约')+'</h2>'+list.map(o=>`<article data-id="${esc(o.id)}"><strong>${tab==='avail'?'可接预约':'已接单'}</strong><h2>${esc(o.service)}</h2><p>${esc(o.community)} · ${esc(o.place)}</p><p>${esc(o.date)}　${esc(o.start)}—${esc(o.end)}</p><small>订单号 ${esc(o.id)}</small>${tab==='avail'?btn('claim','查看订单详情'):''}</article>`).join('')+(!list.length?(tab==='avail'?'<p>本社区暂无可接订单</p>':'<p>还没有已接预约</p>'):'');
}
async function openOrder(id,source='slot'){
 const o=(await api(source==='nearby'?'/api/nearby':'/api/available')).find(item=>item.id===id);
 if(!o){await page('avail');err.textContent='该订单已更新或不再符合接单条件。';return}
 const day=new Date(o.date+'T12:00:00').toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'long'});
 view.innerHTML='<h1>订单详情</h1><article data-id="'+esc(o.id)+'"><strong>等待学生接单</strong><h2>'+esc(o.service)+'</h2><p>'+esc(day)+' · '+esc(o.start)+'—'+esc(o.end)+'</p><p>服务地点 · '+esc(o.community)+' · '+esc(o.place)+'</p><small>订单号 '+esc(o.id)+'</small><div class="actions" data-source="'+source+'" data-id="'+esc(o.id)+'">'+btn('confirm','确认接单')+btn('avail','暂不接单，返回列表')+'</div></article>';
}
function report(e){err.textContent=e.message}
view.onclick=async e=>{const b=e.target.closest('[data-action]')||e.target.closest('article[data-id]')?.querySelector('[data-action="claim"]');if(!b)return;b.disabled=true;const action=b.dataset.action;
 try{if(action==='detail'){const o=await api(admin+'/'+encodeURIComponent(b.parentElement.dataset.id));view.innerHTML='<h1>预约详情</h1><article>'+[['订单号',o.orderNo],['当前状态',state[o.statusKey]],['发起人',o.initiator.displayName],['老人',o.elderlyDisplayName],['确认结果',o.elder.confirmed==null?'待确认':o.elder.confirmed?'已确认':'已拒绝'],['老人处理时间',o.elder.confirmedAt],['接单学生',o.studentDisplayName],['接单时间',o.student.acceptedAt]].map(([k,v])=>`<p>${k} · ${esc(v||'暂无')}</p>`).join('')+'</article>'+btn('admin','返回列表')}
 else if(action==='claim')await openOrder(b.closest('[data-id]').dataset.id,'nearby');
 else if(action==='confirm'){try{await api('/api/orders/'+b.parentElement.dataset.id+'/claim',{source:b.parentElement.dataset.source});await page('mine');err.textContent='接单成功'}catch(ex){await page('avail');report(ex)}}
 else await page(action)}catch(ex){report(ex)}finally{b.disabled=false}};
await page(me.role==='admin'?'admin':'avail');