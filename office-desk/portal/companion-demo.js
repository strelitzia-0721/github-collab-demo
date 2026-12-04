// Virtual household adapter. IndexedDB commits each state transition atomically across tabs.
export const people = { family: '周宁（家属）', elder: '周奶奶', student: '林同学' };
export const links = { family: ['elder'], elder: [] };
export const catalog = { services: ['聊天', '陪同散步'], places: ['测试社区活动室', '社区花园'] };
export const labels = { pending: '等待老人确认', waiting: '等待学生接单', declined: '老人已拒绝', assigned: '已接单', unmatched: '暂无合适学生' };
const connection = new Promise((resolve, reject) => {
  const req = indexedDB.open('companion-demo-v1', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('orders', {keyPath:'id'});
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
async function transact(mode, run) {
  const db = await connection;
  return new Promise((resolve,reject) => {
    const tx = db.transaction('orders', mode);
    let result, reason;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(reason || tx.error);
    run(tx.objectStore('orders'), value => { result=value; }, message => {reason=new Error(message);tx.abort();});
  });
}
export function list(actor) {
  return transact('readonly',(store,done) => {
    const req=store.getAll();
    req.onsuccess=()=>done(req.result.filter(o=>actor==='student' ? o.status==='waiting'||o.studentId===actor : o.creator===actor||o.recipient===actor).sort((a,b)=>b.created-a.created));
  });
}
export function create(actor, draft) {
  if (actor!==draft.recipient && !links[actor].includes(draft.recipient)) throw Error('请选择已关联的老人');
  return transact('readwrite',(store,done)=>{
    const order={...draft,id:'DEMO-'+crypto.randomUUID().toUpperCase(),creator:actor,created:Date.now(),status:actor===draft.recipient?'waiting':'pending'};
    store.add(order);done(order);
  });
}
export function decide(actor,id,accepted) {
  return transact('readwrite',(store,done,fail)=>{
    const req=store.get(id);
    req.onsuccess=()=>{
      const order=req.result;
      if (!order||order.recipient!==actor||order.status!=='pending') return fail('预约已更新，请刷新查看');
      order.status=accepted?'waiting':'declined';
      store.put(order);done(order);
    };
  });
}
export function claim(actor,id) {
  return transact('readwrite',(store,done,fail)=>{
    const request=store.get(id);
    request.onsuccess=()=>{
      const order=request.result;
      if(actor!=='student'||order?.status!=='waiting') return fail('当前订单无法接单，请刷新预约');
      order.status='assigned';
      order.studentId=actor;
      order.studentName=people[actor];
      store.put(order);
      done(order);
    };
  });
}