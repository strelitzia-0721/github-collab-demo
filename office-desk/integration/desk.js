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
async function page(tab){
 current=tab;err.textContent='';view.textContent='正在读取…';
 if(me.role==='admin'){
 const q=new URLSearchParams({orderNo:filter,status});const result=await api(admin+'?'+q);
 view.innerHTML='<h1>陪伴预约</h1><form id="search"><label>订单号<input name="orderNo" value="'+esc(filter)+'"></label><label>预约状态<select name="status"><option value="">全部状态</option>'+Object.entries(state).map(([k,v])=>`<option value="${k}" ${k===status?'selected':''}>${v}</option>`).join('')+'</select></label><button>查询预约</button></form>'+result.items.map(o=>`<article data-id="${esc(o.orderNo)}"><strong>${esc(state[o.statusKey]||o.statusLabel)}</strong><h2>${esc(o.serviceName)}</h2><p>${esc(o.community)} · ${esc(o.startAt)} 至 ${esc(o.endAt)}</p><p>老人 ${esc(o.elderlyDisplayName)} · 接单学生 ${esc(o.studentDisplayName||'暂无')}</p><small>订单号 ${esc(o.orderNo)}</small>${btn('detail','查看详情')}</article>`).join('');
 view.querySelector('form').onsubmit=e=>{e.preventDefault();filter=e.target.orderNo.value;status=e.target.status.value;page('admin').catch(report)};return;
 }
 const nav='<h1>学生服务台</h1><nav>'+btn('slots','我的空闲时间')+btn('avail','可接预约')+btn('mine','我已接的预约')+'</nav>';
 if(tab==='slots'){
 const slots=await api('/api/slots');const s=slots[0]||{date:'2026-12-05',start:'14:00',end:'16:00',community:'测试社区'};
 view.innerHTML=nav+'<h2>我的空闲时间</h2><form>'+[['community','服务社区','text'],['date','日期','date'],['start','开始时间','time'],['end','结束时间','time']].map(([k,l,t])=>`<label>${l}<input required type="${t}" name="${k}" value="${esc(s[k])}"></label>`).join('')+'<button class="primary">保存空闲时间</button></form>'+slots.map(s=>`<p>${esc(s.date)} · ${esc(s.start)}—${esc(s.end)} · ${esc(s.community)}</p>`).join('');
 view.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector('button');b.disabled=true;try{await api('/api/slots',Object.fromEntries(new FormData(f)));await page('slots');err.textContent='空闲时间已保存'}catch(ex){report(ex)}finally{b.disabled=false}};return;
 }
 const list=await api(tab==='avail'?'/api/available':'/api/orders');
 view.innerHTML=nav+'<h2>'+(tab==='avail'?'可接预约':'我已接的预约')+'</h2>'+list.map(o=>`<article data-id="${esc(o.id)}"><strong>${tab==='avail'?'可接预约':'已接单'}</strong><h2>${esc(o.service)}</h2><p>${esc(o.community)} · ${esc(o.place)}</p><p>${esc(o.date)}　${esc(o.start)}—${esc(o.end)}</p><small>订单号 ${esc(o.id)}</small>${tab==='avail'?btn('claim','接单'):''}</article>`).join('')+(!list.length?(tab==='avail'?'<p>当前时段暂无可接预约</p>'+btn('slots','修改空闲时间'):'<p>还没有已接预约</p>'):'');
}
function report(e){err.textContent=e.message}
view.onclick=async e=>{const b=e.target.closest('[data-action]');if(!b)return;b.disabled=true;const action=b.dataset.action;
 try{if(action==='detail'){const o=await api(admin+'/'+encodeURIComponent(b.parentElement.dataset.id));view.innerHTML='<h1>预约详情</h1><article>'+[['订单号',o.orderNo],['当前状态',state[o.statusKey]],['发起人',o.initiator.displayName],['老人',o.elderlyDisplayName],['确认结果',o.elder.confirmed==null?'待确认':o.elder.confirmed?'已确认':'已拒绝'],['老人处理时间',o.elder.confirmedAt],['接单学生',o.studentDisplayName],['接单时间',o.student.acceptedAt]].map(([k,v])=>`<p>${k} · ${esc(v||'暂无')}</p>`).join('')+'</article>'+btn('admin','返回列表')}
 else if(action==='claim'){selected=b.parentElement.dataset.id;b.replaceWith(Object.assign(document.createElement('button'),{textContent:'确认接单'}));const confirm=view.querySelector('article[data-id="'+CSS.escape(selected)+'"] button');confirm.dataset.action='confirm';confirm.before('请核对以上服务时间和地点。');}
 else if(action==='confirm'){try{await api('/api/orders/'+b.parentElement.dataset.id+'/claim',{});await page('mine');err.textContent='接单成功'}catch(ex){await page('avail');report(ex)}}
 else await page(action)}catch(ex){report(ex)}finally{b.disabled=false}};
await page(me.role==='admin'?'admin':'avail');