export const people={family:'周宁（家属）',elder:'周奶奶',student:'林同学'};
export const links={family:['elder'],elder:[]};
export const catalog={services:['聊天','陪同散步'],places:['测试社区活动室','社区花园']};
export const labels={pending:'等待老人确认',waiting:'等待学生接单',declined:'老人已拒绝',assigned:'已接单',unmatched:'暂无合适学生'};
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