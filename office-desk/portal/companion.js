import {myLogin,people,links,catalog,labels,list,create,decide,claim} from './companion-api.js';
const role=document.body.dataset.role || new URLSearchParams(location.search).get('role'); const actor=['elder','student'].includes(role)?role:'family';
const view=document.querySelector('#view'), error=document.querySelector('#error');
document.querySelector('#account').textContent=people[actor];
let draft, busy=false;
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(action,title,primary=false)=>`<button data-action="${action}" class="${primary?'primary':''}">${title}</button>`;
function show(html){error.textContent='';view.innerHTML=html;window.scrollTo(0,0)}
function localDate(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function clock(time){const [h,m]=time.split(':').map(Number);return (h<6?'凌晨':h<12?'上午':h<18?'下午':'晚上')+(h%12||12)+'点'+(m===30?'半':m?m+'分':'')}
function summary(o){const d=new Date(o.date+'T12:00:00');return `${d.getMonth()+1} 月 ${d.getDate()} 日 星期${'日一二三四五六'[d.getDay()]}，${clock(o.start)}到${clock(o.end)}，在${escape(o.place)}${escape(o.service)}。`}
function card(o){
  if(actor==='elder' && o.status==='pending'){
    return `<article><p class="status">等待老人确认</p><p>家属${escape((people[o.creator]||o.creator).split('（')[0])}为您预约了陪伴</p><h2>${summary(o)}</h2><div class="actions" data-id="${escape(o.id)}">${btn('yes','同意这次陪伴',true)}${btn('no','这次不方便')}</div><small style="overflow-wrap:anywhere">订单号 ${escape(o.id)}</small></article>`;
  }
  return `<article><p class="status">${escape((o.status==='confirmed'&&o.hasCandidate===false?'等待学生接单 · 暂无合适学生':labels[o.status])||'状态待更新')}</p>${actor==="elder"&&o.status==="confirmed"&&o.creator!==myLogin?"<p>您已同意，正在等待学生接单。</p>":""}<p>${summary(o)}</p><p>服务对象 · ${escape(people[o.recipient]||o.recipient)}</p><small style="overflow-wrap:anywhere">订单号 ${escape(o.id)}</small>${o.status==='accepted'&&o.studentName?'<p>接单学生 · '+escape(o.studentName)+'</p>':''}${o.status==='pending'&&actor===o.recipient?`<div class="actions" data-id="${escape(o.id)}">${btn('yes','同意这次陪伴',true)}${btn('no','这次不方便')}</div>`:''}${actor==="student"&&o.status==="confirmed"?`<div data-id="${escape(o.id)}">${btn("claim","接下这单",true)}</div>`:""}</article>`}
const roleNames={family:'家属',elder:'老人',student:'学生'};
async function home(){renderHome(await list(actor))}
function familyCard(order){
  const date=new Date(order.date+'T12:00:00');
  const day=date.toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'});
  const status=order.status==='accepted'&&order.studentName?order.studentName+'已接单':(order.status==='confirmed'&&order.hasCandidate===false?'等待学生接单 · 暂无合适学生':labels[order.status])||'状态待更新';
  return `<article><h2 style="margin:0 0 10px">${escape(status)}</h2><p>${day} · ${clock(order.start)}到${clock(order.end)}</p><p>${escape(order.place)} · ${escape(order.service)}</p><div data-id="${escape(order.id)}">${btn('refresh-detail','查看详情')}</div></article>`;
}
function renderHome(rows){
  if(actor==="elder") rows.sort((a,b)=>Number(b.status==="pending")-Number(a.status==="pending"));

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
function form(){show(`<h1>预约陪伴</h1><form><label>服务对象<select name="recipient">${(draft.recipient===myLogin?[myLogin]:links[actor]).map(v=>`<option value="${v}">${escape(people[v]||v)}</option>`).join('')}</select></label><label>服务项目<select name="service">${options(catalog.services,draft.service)}</select></label><label>社区地点<select name="place">${options(catalog.places,draft.place)}</select></label><label>日期<input required name="date" type="date" min="${localDate(new Date())}" value="${draft.date}"></label><label>开始时间<input required name="start" type="time" value="${draft.start}"></label><label>结束时间<input required name="end" type="time" value="${draft.end}"></label><div class="actions"><button class="primary">核对预约</button></div></form>${btn('home','返回首页')}`);
view.querySelector('form').onsubmit=e=>{e.preventDefault();const values=Object.fromEntries(new FormData(e.target));if(Object.keys(values).some(k=>values[k]!==draft[k]))draft.requestId=crypto.randomUUID();Object.assign(draft,values);if(draft.end<=draft.start||new Date(draft.date+'T'+draft.start)<=new Date()){error.textContent='请选择未来的开始时间，结束时间要晚于开始时间。';return}show(`<h1>确认这次陪伴</h1><article><p>为 ${escape(people[draft.recipient]||draft.recipient)} 预约</p><h2>${summary(draft)}</h2>${catalog.fee!=null?"<p>费用 "+escape(catalog.fee)+" "+escape(catalog.currency||"")+"</p>":""}</article><div class="actions">${btn('send','确认提交',true)}${btn('edit','返回修改')}</div>`)}}
function detail(o){show('<h1>预约详情</h1>'+card(o)+`<div data-id="${escape(o.id)}">${btn("refresh-detail","刷新接单状态")}</div>`+btn('home','返回首页'))}
view.addEventListener('click',async e=>{
 const button=e.target.closest('[data-action]');if(!button||busy)return;
 busy=true;button.disabled=true;
 try{switch(button.dataset.action){
 case 'claim':detail(await claim(actor,button.parentElement.dataset.id));break;
 case 'refresh-detail':{const rows=await list(actor);const order=rows.find(row=>row.id===button.parentElement.dataset.id);if(order) detail(order);else await home();break}
 case 'home':await home();break;
 case 'self':case 'relative':draft={requestId:crypto.randomUUID(),recipient:button.dataset.action==='self'?myLogin:links[actor][0],service:catalog.services[0],place:catalog.places[0],date:'',start:'15:00',end:'15:30'};form();break;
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