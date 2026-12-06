export const people={family:'周宁（家属）',elder:'周奶奶',student:'林同学'};
const current=await api(null,'/api/me');
export const myLogin=current.username; people[current.role]=current.name; people[myLogin]=current.name;
Object.assign(people,current.recipientNames);
export const links={family:current.recipients,elder:[]};
export const catalog={services:[current.service.name],places:[current.service.location],fee:current.service.price,currency:current.service.currency};
export const labels={pending:'等待老人确认',confirmed:'等待学生接单',accepted:'已接单',completed:'服务已完成',cancelled:'已取消',rejected:'老人已拒绝'};
async function api(actor,path,data){
  const response=await fetch(path,{method:data?'POST':'GET',headers:{'Content-Type':'application/json',...(actor?{'X-Page-Role':actor}:{})},body:data?JSON.stringify(data):undefined});
  if(response.status===401||response.status===412){location.replace('/');throw Error('请重新登录')}
  const result=await response.json();
  if(!response.ok)throw Error(result.message);
  return result;
}
document.querySelector('#signout')?.addEventListener('click',async()=>{
  try{await api(null,'/api/logout',{});location.replace('/')}catch(error){document.querySelector('#error').textContent=error.message}
});
window.addEventListener('pageshow',async()=>{
  try{const me=await api(null,'/api/me');if(me.role!==document.body.dataset.role)location.replace('/')}catch{}
});
export const list=actor=>api(actor,'/api/orders');
export const create=(actor,draft)=>api(actor,'/api/orders',draft);
export const decide=(actor,id,agree)=>api(actor,'/api/orders/'+encodeURIComponent(id)+'/'+(agree?'agree':'decline'),{});
export const claim=(actor,id)=>api(actor,'/api/orders/'+encodeURIComponent(id)+'/claim',{});
export const closeService=(actor,id,data)=>api(actor,'/api/orders/'+encodeURIComponent(id)+'/closure',data);

export const rateService=(actor,id,data)=>api(actor,'/api/orders/'+encodeURIComponent(id)+'/review',data);
