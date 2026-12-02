import {people,links,catalog,labels,list,create,decide} from './companion-demo.js';
const actor=new URLSearchParams(location.search).get('role')==='elder'?'elder':'family';
const view=document.querySelector('#view'), error=document.querySelector('#error');
document.querySelector('#account').textContent=people[actor];
let draft, busy=false;
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(action,title,primary=false)=>`<button data-action="${action}" class="${primary?'primary':''}">${title}</button>`;
function show(html){error.textContent='';view.innerHTML=html;window.scrollTo(0,0)}
function localDate(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function clock(time){const [h,m]=time.split(':').map(Number);return (h<6?'凌晨':h<12?'上午':h<18?'下午':'晚上')+(h%12||12)+'点'+(m===30?'半':m?m+'分':'')}
function summary(o){const d=new Date(o.date+'T12:00:00');return `${d.getMonth()+1} 月 ${d.getDate()} 日 星期${'日一二三四五六'[d.getDay()]}，${clock(o.start)}到${clock(o.end)}，在${escape(o.place)}${escape(o.service)}。`}
function card(o){return `<article><p class="status">${escape(labels[o.status]||'状态待更新')}</p><p>${summary(o)}</p><p>服务对象 · ${escape(people[o.recipient])}</p><small style="overflow-wrap:anywhere">订单号 ${escape(o.id)}</small>${o.status==='assigned'&&o.studentName?'<p>接单学生 · '+escape(o.studentName)+'</p>':''}${o.status==='pending'&&actor===o.recipient?`<div class="actions" data-id="${escape(o.id)}">${btn('yes','同意这次陪伴',true)}${btn('no','这次不方便')}</div>`:''}</article>`}
async function home(){const rows=await list(actor);show(`<h1>${actor==='elder'?'老人':'家属'}首页</h1><div class="actions">${btn('self','为自己预约',true)}${links[actor].length?btn('relative','为家人预约'):''}</div><h2>我的陪伴预约</h2>${btn('home','刷新预约')}${rows.map(card).join('')||'<p>目前没有预约。</p>'}<a href="?role=${actor==='elder'?'family':'elder'}">切换到${actor==='elder'?'家属':'老人'}演示账号</a>`)}
const options=(values,current)=>values.map(v=>`<option ${v===current?'selected':''}>${escape(v)}</option>`).join('');
function form(){show(`<h1>预约陪伴</h1><form><label>服务对象<select name="recipient">${(draft.recipient===actor?[actor]:links[actor]).map(v=>`<option value="${v}">${people[v]}</option>`).join('')}</select></label><label>服务项目<select name="service">${options(catalog.services,draft.service)}</select></label><label>社区地点<select name="place">${options(catalog.places,draft.place)}</select></label><label>日期<input required name="date" type="date" min="${localDate(new Date())}" value="${draft.date}"></label><label>开始时间<input required name="start" type="time" value="${draft.start}"></label><label>结束时间<input required name="end" type="time" value="${draft.end}"></label><div class="actions"><button class="primary">核对预约</button></div></form>${btn('home','返回首页')}`);
view.querySelector('form').onsubmit=e=>{e.preventDefault();Object.assign(draft,Object.fromEntries(new FormData(e.target)));if(draft.end<=draft.start||new Date(draft.date+'T'+draft.start)<=new Date()){error.textContent='请选择未来的开始时间，结束时间要晚于开始时间。';return}show(`<h1>确认这次陪伴</h1><article><p>为 ${people[draft.recipient]} 预约</p><h2>${summary(draft)}</h2></article><div class="actions">${btn('send','确认提交',true)}${btn('edit','返回修改')}</div>`)}}
function detail(o){show('<h1>预约详情</h1>'+card(o)+btn('home','返回首页'))}
view.addEventListener('click',async e=>{
 const button=e.target.closest('[data-action]');if(!button||busy)return;
 busy=true;button.disabled=true;
 try{switch(button.dataset.action){
 case 'home':await home();break;
 case 'self':case 'relative':draft={recipient:button.dataset.action==='self'?actor:links[actor][0],service:catalog.services[0],place:catalog.places[0],date:'',start:'15:00',end:'15:30'};form();break;
 case 'edit':form();break;
 case 'send':detail(await create(actor,draft));break;
 case 'yes':case 'no':detail(await decide(actor,button.parentElement.dataset.id,button.dataset.action==='yes'));break;
 }}catch(err){error.textContent=(err.message||'操作失败')+'。请重试。'}finally{busy=false;button.disabled=false}
});
home().catch(()=>{show(btn('home','重新读取预约'));error.textContent='无法读取演示订单，请检查浏览器存储后重试。'});