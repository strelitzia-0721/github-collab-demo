import {appointmentSummary} from './appointment-summary.mjs';
import {rateService,closeService,myLogin,people,links,catalog,labels,list,create,decide,claim} from './companion-api.js';
const role=document.body.dataset.role || new URLSearchParams(location.search).get('role'); const actor=['elder','student'].includes(role)?role:'family';
const view=document.querySelector('#view'), error=document.querySelector('#error');
document.querySelector('#account').textContent=people[actor];
let draft, busy=false;
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(action,title,primary=false)=>`<button data-action="${action}" class="${primary?'primary':''}">${title}</button>`;
function show(html){error.textContent='';view.innerHTML=html;window.scrollTo(0,0)}
function localDate(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function clock(time){const [h,m]=time.split(':').map(Number);return (h<6?'凌晨':h<12?'上午':h<18?'下午':'晚上')+(h%12||12)+'点'+(m===30?'半':m?m+'分':'')}
function todayBeijing(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date())}
function summary(o){return escape(appointmentSummary(o))}
function contact(o){return actor==='elder'&&o.status==='accepted'?'<p><a href="/chat/'+encodeURIComponent(o.id)+'">联系学生</a></p>':''}
function noteBlock(order){
  return order.familyNote?'<p><strong>家属留言</strong>　'+escape(order.familyNote)+'</p>':'';
}
function reviews(o){
 if(o.status!=='completed')return '';
 const entries=Object.entries(o.reviews||{}).map(([role,r])=>'<p><b>'+(role==='elder'?'老人评价':'代约家属评价')+' · '+Number(r.stars)+' 星</b><br>'+r.tags.map(escape).join(' · ')+' '+escape(r.comment)+'</p>').join('');
 const allowed=actor==='elder'?o.recipient===myLogin:o.creator===myLogin&&o.recipient!==myLogin;
 return entries+(allowed&&!o.reviews?.[actor]?'<div data-id="'+escape(o.id)+'">'+btn('rate','评价这次陪伴')+'</div>':'');
}
function ratingForm(id){
 const tags=['准时到达','耐心倾听','沟通清楚','希望更准时','希望多些沟通'];
 show('<h1>评价这次陪伴</h1><form class="rating"><fieldset><legend>这次陪伴，您满意吗？</legend><div class="stars">'+
 [1,2,3,4,5].map(n=>'<label><input required type="radio" name="stars" value="'+n+'"><span aria-hidden="true">★</span>'+n+'星</label>').join('')+
 '</div><p role="status"></p></fieldset><fieldset><legend>哪些方面想说一说？（选填）</legend>'+tags.map(t=>'<label><input type="checkbox" name="tag" value="'+t+'">'+t+'</label>').join('')+'</fieldset><label>留言（选填）<textarea name="comment" maxlength="300" rows="3"></textarea></label><button class="primary">提交评价</button></form>'+btn('home','返回首页'));
 const form=view.querySelector('form');
 form.onchange=()=>{const n=Number(form.elements.stars.value);form.querySelector('[role=status]').textContent=['','很不满意','不太满意','一般','满意','非常满意'][n];};
 form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('button');if(button.disabled)return;button.disabled=true;
 try{const data=new FormData(form);detail(await rateService(actor,id,{stars:Number(data.get('stars')),tags:data.getAll('tag'),comment:data.get('comment')}));}
 catch(ex){error.textContent=ex.message;button.disabled=false}};
}
function closureInfo(o){
 const c=o.closure;
 if(!c)return '';
 if(c.completedAt)return '<p>服务完成时间 · '+escape(c.completedAt)+'</p>';
 return '<p>学生提交结束 · '+escape(c.submittedAt)+'</p>'+(c.feedback?'<p>问题反馈：'+escape(c.feedback)+'</p>':'');
}
function closureActions(o){
 if(actor!=='elder'||o.status!=='accepted'||!o.closure?.submittedAt)return '';
 return '<div class="actions" data-id="'+escape(o.id)+'">'+btn('finish',o.closure.feedback?'问题已解决，确认完成':'确认服务已完成',true)+
 '<details><summary>服务有问题</summary><label>问题说明<textarea maxlength="300" rows="3"></textarea></label>'+btn('feedback','提交问题反馈')+'</details></div>';
}
function familyFeedback(order){
  if(order.creator===order.recipient)return '';
  const name=escape(order.recipientName||order.recipient);
  if(order.elderDecision==null)return order.status==='pending'&&!order.expired?'<p>等'+name+'在老人端确认这次陪伴。</p>':'';
  const when=order.elderDecisionAt?' · '+escape(order.elderDecisionAt.slice(5,16)):'';
  return '<p>'+name+(order.elderDecision?'已同意这次陪伴':'回复了“这次不方便”')+when+'</p>';
}
function card(o){
  if(o.expired)return '<article><strong>已超过最晚开始时间</strong><p>'+summary(o)+'</p><p>可从首页重新预约。</p></article>';
  if(actor==='elder' && o.status==='pending'){
    return `<article><p class="status">等待老人确认</p><p>家属${escape(o.creatorName||people[o.creator]||o.creator)}为您预约了陪伴</p>${noteBlock(o)}<h2>${summary(o)}</h2><div class="actions" data-id="${escape(o.id)}">${btn('yes','同意这次陪伴',true)}${btn('no','这次不方便')}</div><small style="overflow-wrap:anywhere">订单号 ${escape(o.id)}</small></article>`;
  }
  return `<article><p class="status">${escape((o.statusLabel||labels[o.status])||'状态待更新')}</p>${o.matchState==='no_candidate'?'<p>当前没有学生能覆盖整个服务时段。您可以稍后刷新预约，或联系社区协助调整时间。</p>':''}<p>${summary(o)}</p><p>服务对象 · ${escape(o.recipientName||people[o.recipient]||o.recipient)}</p>${contact(o)}${closureInfo(o)}${closureActions(o)}${reviews(o)}${noteBlock(o)}${actor==='family'?familyFeedback(o):''}<small style="overflow-wrap:anywhere">订单号 ${escape(o.id)}</small>${o.status==='accepted'&&o.studentName?'<p>接单学生 · '+escape(o.studentName)+'</p>':''}${o.status==='pending'&&actor===o.recipient?`<div class="actions" data-id="${escape(o.id)}">${btn('yes','同意这次陪伴',true)}${btn('no','这次不方便')}</div>`:''}${actor==="student"&&o.status==="confirmed"?`<div data-id="${escape(o.id)}">${btn("claim","接下这单",true)}</div>`:""}</article>`}
const roleNames={family:'家属',elder:'老人',student:'学生'};
async function home(){renderHome(await list(actor))}
function familyCard(order){
  const date=new Date(order.date+'T12:00:00');
  const day=date.toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'});
  const status=order.expired?'已超过最晚开始时间':order.status==='accepted'&&!order.closure&&order.studentName?order.studentName+'已接单':(order.statusLabel||labels[order.status])||'状态待更新';
  return `<article><p>服务对象 · ${escape(order.recipientName||order.recipient)}</p><h2 style="margin:0 0 10px">${escape(status)}</h2>${familyFeedback(order)}${closureInfo(order)}<p>${summary(order)}</p><p>${escape(order.place)} · ${escape(order.service)}</p><div data-id="${escape(order.id)}">${btn('refresh-detail','查看详情')}</div></article>`;
}
function startOf(order){
  return Date.parse(order.date+'T'+order.start+':00+08:00');
}
function isHistory(order){
  return ['completed','cancelled','rejected'].includes(order.status)||order.expired;
}
function history(rows){
  const archived=rows.filter(isHistory).sort((a,b)=>startOf(b)-startOf(a));
  show('<h1>我的历史订单</h1>'+btn('home','返回首页')+
    (archived.length?archived.map(card).join(''):'<p>暂无已完成或已结束的预约。</p>'));
}
const elderIcons={
 confirm:'<path d="M5 4h14v16H5z M8 12l3 3 5-6"/>',
 visit:'<circle cx="8" cy="7" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20v-2a6 6 0 0 1 12 0v2m1-7a5 5 0 0 1 7 5v2"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 11h18m-13 5h4"/>',
 sun:'<path d="M2 18h20M6 16a6 6 0 0 1 12 0M12 3v3M3 8l3 2m15-2-3 2"/>',
 list:'<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8m-8 4h8m-8 4h5"/>',
 history:'<path d="M3 10a9 9 0 1 1 1 8M3 4v6h6m3-3v6l4 2"/>'
};
function elderLabel(key,text){
 return '<span class="elder-label"><span aria-hidden="true" class="elder-icon '+key+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+elderIcons[key]+'</svg></span>'+text+'</span>';
}
function elderHome(rows){
  const active=rows.filter(o=>!isHistory(o)).sort((a,b)=>startOf(a)-startOf(b));
  const now=Date.now();
  const next=active.find(o=>o.status==='accepted' && startOf(o)>=now);
  const pending=active.filter(o=>o.status==='pending');
  const others=active.filter(o=>o!==next && o.status!=='pending');
  let reminder='<p>有学生接单后，这里会显示预约时间。</p>';
  if(next){
    const day=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',weekday:'long'}).format(startOf(next));
    reminder='<article><strong>学生已接单</strong><h2>'+escape(day)+' · '+clock(next.start)+'</h2><p>'+escape(next.studentName||'接单学生')+'将在'+escape(next.place)+'为您提供'+escape(next.service)+'。</p><div data-id="'+escape(next.id)+'">'+btn('refresh-detail','查看预约详情')+'</div>'+contact(next)+'</article>';
  }
  show('<h1>陪伴预约首页</h1>'+
    (pending.length?'<h2>'+elderLabel('confirm','请您确认')+'</h2>'+pending.map(card).join(''):'')+
    '<section class="next-visit"><h2>'+elderLabel('visit','我的下一次陪伴')+'</h2>'+reminder+'</section>'+
    '<div class="booking-choices">'+btn('self',elderLabel('calendar','预约指定时间'),true)+btn('today',elderLabel('sun','今天想找人陪'))+'</div>'+btn('home','刷新预约')+
    (others.length?'<h2>'+elderLabel('list','其他未结束的预约')+'</h2>'+others.map(card).join(''):'')+
    '<div class="history-entry">'+btn('history',elderLabel('history','查看历史订单'))+'</div>');
}
async function updateInbox(){
 const panel=document.querySelector('#family-inbox');
 if(!panel||document.hidden)return;
 try{
  const r=await fetch('/api/identity',{cache:'no-store'});
  if(!r.ok)return;
  const data=await r.json();
  if(!panel.isConnected||data.role!=='elder')return;
  const items=data.items;
  panel.textContent=items.length?String(items.length):'';
  panel.parentElement.setAttribute('aria-label',items.length?'家庭信箱，'+items.length+'条待处理申请':'家庭信箱');
 }catch{/* Keep appointments usable while the inbox is offline. */}
}
if(actor==='elder')setInterval(updateInbox,15000);
function renderHome(rows){
  if(actor==='elder'){elderHome(rows);updateInbox();return}


  if(actor==='family'){
    const shown=new Set();
    const relatives=links.family.map(login=>{
      const name=escape(people[login]||login);
      const related=rows.filter(o=>o.recipient===login);
      const active=related.filter(o=>!isHistory(o) && startOf(o)>=Date.now()).sort((a,b)=>startOf(a)-startOf(b))[0];
      const recent=active||related[0];
      if(recent)shown.add(recent.id);
      const book='<button data-action="relative" data-recipient="'+escape(login)+'">为家人预约</button>';
      return '<article class="relative-card"><h2>'+name+'</h2>'+
        (recent?'<p class="status">'+escape(recent.statusLabel||labels[recent.status])+'</p><p>'+summary(recent)+'</p>'+familyFeedback(recent)+closureInfo(recent)+
         (recent.studentName?'<p>接单学生 · '+escape(recent.studentName)+'</p>':'')+
         '<div data-id="'+escape(recent.id)+'">'+btn('refresh-detail','查看进展',true)+'</div>':'<p>暂无预约安排。</p>')+book+'</article>';
    }).join('');
    const rest=rows.filter(o=>!shown.has(o.id));
    show('<h1>我关心的家人</h1>'+(relatives||'<article><p>还没有关联老人。</p><a href="/identity">输入老人分享的关联码</a></article>')+
      '<div class="actions">'+btn('home','刷新预约')+btn('self','为自己预约')+'</div>'+
      (rest.length?'<h2>其他预约</h2>'+rest.map(familyCard).join(''):''));
    return;
  }
  const booking=actor==='student'?'':btn('self','为自己预约',true)+(links[actor].length?btn('relative','为家人预约'):'');
  const pending=rows.filter(o=>actor==='elder'&&o.status==='pending');
  const featured=actor==='family'?rows.find(o=>['pending','confirmed','accepted'].includes(o.status)):null;
  let progress='';
  if(featured){
    progress='<section aria-label="当前预约"><h2>当前预约进展</h2>'+familyCard(featured)+'</section>';
  }
  const remaining=rows.filter(o=>o!==featured&&!pending.includes(o));
  show(`<h1>${roleNames[actor]}首页</h1>${progress}${pending.length?'<h2>请您确认（'+pending.length+'）</h2>'+pending.map(card).join(''):actor==='elder'?'<p>目前没有需要您确认的预约。家属为您新建预约后，这里会显示同意和拒绝按钮。</p>':''}<div class="actions">${booking}</div><h2>${actor==='student'?'可接与已接预约':featured?'其他预约':'我的陪伴预约'}</h2>${btn('home','刷新预约')}${remaining.map(actor==='family'?familyCard:card).join('')||(featured||pending.length?'':'<p>目前没有预约。</p>')}`);
}
const options=(values,current)=>values.map(v=>`<option ${v===current?'selected':''}>${escape(v)}</option>`).join('');
function form(){const today=draft.bookingType==='today';show(`<h1>预约陪伴</h1><form><label>服务对象<select name="recipient">${(draft.recipient===myLogin?[myLogin]:links[actor]).map(v=>`<option value="${escape(v)}" ${v===draft.recipient?'selected':''}>${escape(people[v]||v)}</option>`).join('')}</select></label><label>预约方式<select name="bookingType"><option value="scheduled">预约指定时段</option><option value="today" ${today?'selected':''}>今天想尽快有人来</option></select></label><label>服务项目<select name="service">${options(catalog.services,draft.service)}</select></label><label>社区地点<select name="place">${options(catalog.places,draft.place)}</select></label>${today?'<label>最晚几点开始（北京时间）<input name="latestStart" type="time" required value="'+(draft.latestStart||'')+'"></label><label>陪伴时长<select name="duration"><option value="30">30 分钟</option><option value="60" '+(Number(draft.duration)===60?'selected':'')+'>60 分钟</option></select></label>':`<label>日期<input required name="date" type="date" min="${localDate(new Date())}" value="${draft.date}"></label><label>开始时间<input required name="start" type="time" value="${draft.start}"></label><label>结束时间<input required name="end" type="time" value="${draft.end}"></label>`}${actor==='family'&&draft.recipient!==myLogin?'<label>给家人的话（选填，最多120字）<input name="familyNote" maxlength="120" value="'+escape(draft.familyNote||'')+'"></label>':''}<div class="actions"><button class="primary">核对预约</button></div></form>${btn('home','返回首页')}`);
view.querySelector('[name=bookingType]').onchange=e=>{Object.assign(draft,Object.fromEntries(new FormData(e.target.form)),{requestId:crypto.randomUUID()});form()};
view.querySelector('form').onsubmit=e=>{e.preventDefault();const values=Object.fromEntries(new FormData(e.target));if(Object.keys(values).some(k=>values[k]!==draft[k]))draft.requestId=crypto.randomUUID();Object.assign(draft,values);if(today){draft.date=todayBeijing();draft.duration=Number(values.duration)}else if(draft.end<=draft.start||new Date(draft.date+'T'+draft.start)<=new Date()){error.textContent='请选择未来的开始时间，结束时间要晚于开始时间。';return}show(`<h1>确认这次陪伴</h1><article><p>为 ${escape(people[draft.recipient]||draft.recipient)} 预约</p><h2>${summary(draft)}</h2>${noteBlock(draft)}${catalog.fee!=null?"<p>费用 "+escape(catalog.fee)+" "+escape(catalog.currency||"")+"</p>":""}</article><div class="actions">${btn('send','确认提交',true)}${btn('edit','返回修改')}</div>`)}}
function detail(o){show('<h1>预约详情</h1>'+card(o)+`<div data-id="${escape(o.id)}">${btn("refresh-detail","刷新接单状态")}</div>`+btn('home','返回首页'))}
view.addEventListener('click',async e=>{
 const button=e.target.closest('[data-action]');if(!button||busy)return;
 busy=true;button.disabled=true;
 try{switch(button.dataset.action){
 case 'rate':ratingForm(button.closest('[data-id]').dataset.id);break;
 case 'finish':case 'feedback':{
   const action=button.dataset.action;
   const container=button.closest('[data-id]');
   const feedback=container.querySelector('textarea').value.trim();
   if(action==='feedback'&&!feedback){throw Error('请先填写问题说明')}
   const updated=await closeService(actor,container.dataset.id,{action:action==='finish'?'confirm':'feedback',feedback});
   detail(updated);break;
 }
 case 'claim':detail(await claim(actor,button.parentElement.dataset.id));break;
 case 'refresh-detail':{const rows=await list(actor);const order=rows.find(row=>row.id===button.parentElement.dataset.id);if(order) detail(order);else await home();break}
 case 'home':await home();break;
 case 'history':history(await list(actor));break;
 case 'self':case 'today':case 'relative':draft={requestId:crypto.randomUUID(),bookingType:button.dataset.action==='today'?'today':'scheduled',recipient:button.dataset.action==='relative'?(button.dataset.recipient||links[actor][0]):myLogin,service:catalog.services[0],place:catalog.places[0],date:'',start:'15:00',end:'15:30'};form();break;
 case 'edit':form();break;
 case 'send':detail(await create(actor,draft));break;
 case 'yes':case 'no':detail(await decide(actor,button.parentElement.dataset.id,button.dataset.action==='yes'));break;
 }}catch(err){error.textContent=(err.message||'操作失败')+'。请重试。'}finally{busy=false;button.disabled=false}
});
let refreshSequence=0;
async function refreshVisible(){
  if(document.hidden||busy)return;
  const anchor=view.firstElementChild;
  const detailButton=anchor?.textContent==='预约详情'?view.querySelector('[data-action="refresh-detail"]'):null;
  if(!detailButton && !view.querySelector('[data-action="home"]')?.textContent.includes('刷新预约'))return;
  const sequence=++refreshSequence;
  try{
    const rows=await list(actor);
    if(sequence!==refreshSequence||busy||view.firstElementChild!==anchor)return;
    const current=rows.find(row=>row.id===detailButton?.parentElement.dataset.id);
    if(current) detail(current);else renderHome(rows);
  }catch{if(view.firstElementChild===anchor)error.textContent='暂时无法更新，请点击刷新重试。'}
}
window.addEventListener('focus',refreshVisible);
window.addEventListener('pageshow',refreshVisible);
document.addEventListener('visibilitychange',refreshVisible);
home().catch(()=>{show(btn('home','重新读取预约'));error.textContent='无法读取演示订单，请检查浏览器存储后重试。'});