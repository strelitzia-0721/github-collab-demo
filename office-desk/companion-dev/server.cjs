// Loopback integration service for a pre-linked test household. Requires Node 22.13+.
const http = require('node:http');
const {DatabaseSync} = require('node:sqlite');
const {randomUUID,randomBytes,scryptSync,timingSafeEqual} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const db = new DatabaseSync(process.env.COMPANION_DB || path.join(__dirname,'orders.sqlite'));
db.exec("CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, creator TEXT, recipient TEXT, status TEXT, studentName TEXT, draft TEXT, created INTEGER)");
if(!db.prepare('PRAGMA table_info(orders)').all().some(c=>c.name==='requestId'))db.exec('ALTER TABLE orders ADD COLUMN requestId TEXT');
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS orders_request ON orders(creator, requestId)');
const sessions = new Map();
const port = Number(process.env.COMPANION_PORT || 18953);
const roles = ['family','elder','student'];
db.exec('CREATE TABLE IF NOT EXISTS accounts(username TEXT PRIMARY KEY, role TEXT UNIQUE, salt TEXT, digest BLOB)');
for(const role of roles){
  if(db.prepare('SELECT username FROM accounts WHERE role=?').get(role))continue;
  const password=process.env['COMPANION_'+role.toUpperCase()+'_PASSWORD'];
  if(!password)throw Error('首次启动请设置 COMPANION_'+role.toUpperCase()+'_PASSWORD');
  const salt=randomBytes(16).toString('hex');
  db.prepare('INSERT INTO accounts VALUES(?,?,?,?)').run(role,role,salt,scryptSync(password,salt,64));
}
const cookieName='companion_session_'+port;
const step = db.prepare('UPDATE orders SET status=?,studentName=? WHERE id=? AND status=? AND (? = recipient OR ? = 1)');
function profile(row){return {...JSON.parse(row.draft),id:row.id,creator:row.creator,recipient:row.recipient,status:row.status,studentName:row.studentName};}
function reject(code,message){throw Object.assign(new Error(message),{code});}
const assets = {'/family.html':'text/html','/elder.html':'text/html','/student.html':'text/html','/companion-entry.html':'text/html','/companion.html':'text/html','/companion.js':'text/javascript','/companion-api.js':'text/javascript'};
http.createServer(async(req,res)=>{
  function json(code,value){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));}
  try{
    const allowPublic = process.env.COMPANION_ALLOW_PUBLIC === '1';
    const loopbackHosts = ['127.0.0.1:' + port, 'localhost:' + port];
    if (!allowPublic && !loopbackHosts.includes(req.headers.host)) {
      return json(403, {message: '仅支持本机测试'});
    }
    const url=new URL(req.url,'http://'+req.headers.host);
    const token=(req.headers.cookie||'').split(';').map(c=>c.trim()).find(c=>c.startsWith(cookieName+'='))?.slice(cookieName.length+1);
    const session=sessions.get(token);
    const actor=session && session.until>Date.now()?session.role:null;
    if(session&&!actor)sessions.delete(token);
    function redirect(target){res.writeHead(303,{Location:target,'Cache-Control':'no-store'});res.end();}
    const file=url.pathname==='/'?'/companion-entry.html':url.pathname;
    if(req.method==='GET' && assets[file]==='text/html'){
      const target=actor?'/'+actor+'.html':'/companion-entry.html';
      if(file!==target)return redirect(target);
    }
    if(req.method==='GET' && Object.hasOwn(assets,file)){
      let body=fs.readFileSync(path.join(__dirname,'../portal',file.slice(1)),'utf8');
      if(actor && assets[file]==='text/html')body=body.replace('</header>', '<button id="signout" type="button">退出登录</button></header>');
      if(assets[file]==='text/html')body=body.replace('数据仅保存在当前浏览器','本机联调服务 · 虚拟账号');
      res.writeHead(200,{'Content-Type':assets[file]+'; charset=utf-8','Cache-Control':'no-store'});return res.end(body);
    }
    let data={};
    if(req.method==='POST'){
      const allowedOrigins = ['http://' + req.headers.host];
      if (allowPublic) {
        allowedOrigins.push('https://' + req.headers.host);
      }
      if (!allowedOrigins.includes(req.headers.origin) || req.headers['content-type'] !== 'application/json') {
        reject(403, '请求来源无效');
      }
      let body='';for await(const part of req){body+=part;if(body.length>8192)reject(413,'请求过长');}data=JSON.parse(body);
    }
    if(file==='/api/login' && req.method==='POST'){
      const account=db.prepare('SELECT * FROM accounts WHERE username=?').get(String(data.username||''));
      const digest=scryptSync(String(data.password||''),account?.salt||'invalid-user',64);
      if(!account||!timingSafeEqual(digest,account.digest))reject(401,'账号或密码错误');
      const key=randomUUID();
      if(token)sessions.delete(token);
      sessions.set(key,{role:account.role,until:Date.now()+8*3600000});
      res.setHeader('Set-Cookie',cookieName+'='+key+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800');
      return json(200,{role:account.role,home:'/'+account.role+'.html'});
    }
    if(file==='/api/logout' && req.method==='POST'){
      sessions.delete(token);
      res.setHeader('Set-Cookie',cookieName+'=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
      return json(200,{});
    }
    if(!actor)reject(401,'请先登录');
    if(req.headers['x-page-role'] && req.headers['x-page-role']!==actor)reject(412,'账号已切换，请重新进入');
    if(file==='/api/me' && req.method==='GET')return json(200,{role:actor});
    if(file==='/api/orders' && req.method==='GET'){
      const rows=actor==='student'?db.prepare("SELECT * FROM orders WHERE status IN ('waiting','assigned') ORDER BY created DESC").all():db.prepare('SELECT * FROM orders WHERE recipient=? OR creator=? ORDER BY created DESC').all(actor,actor);
      return json(200,rows.map(profile));
    }
    if(file==='/api/orders' && req.method==='POST'){
      const {recipient,service,place,date,start,end,requestId}=data;
      if(typeof requestId!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(requestId))reject(400,'缺少提交标识，请重新打开表单');
      const draftJSON=JSON.stringify({service,place,date,start,end});
      const existing=db.prepare('SELECT * FROM orders WHERE creator=? AND requestId=?').get(actor,requestId);
      if(existing){
        if(existing.recipient!==recipient||existing.draft!==draftJSON)reject(409,'提交标识已对应另一笔预约');
        return json(200,profile(existing));
      }
      if(actor==='student'||!(recipient===actor||(actor==='family'&&recipient==='elder')))reject(403,'请选择关联老人');
      if(!['聊天','陪同散步'].includes(service)||!['测试社区活动室','社区花园'].includes(place)||!/^\d{4}-\d\d-\d\d$/.test(date)||![start,end].every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t))||end<=start||!(Date.parse(date+'T'+start)>Date.now()))reject(400,'预约内容或时间无效');
      const id='ZB-'+randomUUID(), status=actor===recipient?'waiting':'pending';
      db.prepare('INSERT INTO orders(id,creator,recipient,status,studentName,draft,created,requestId) VALUES(?,?,?,?,?,?,?,?)').run(id,actor,recipient,status,'',draftJSON,Date.now(),requestId);
      return json(201,profile(db.prepare('SELECT * FROM orders WHERE id=?').get(id)));
    }
    const match=file.match(/^\/api\/orders\/([\w-]+)\/(agree|decline|claim)$/);
    if(req.method==='POST'&&match){
      const [,id,action]=match,claim=action==='claim';
      if(claim?actor!=='student':actor!=='elder')reject(403,'该账号无法执行此操作');
      const result=step.run(claim?'assigned':action==='agree'?'waiting':'declined',claim?'林同学':'',id,claim?'waiting':'pending',actor,claim?1:0);
      if(!result.changes)reject(409,'预约状态已变更或不属于当前账号');
      return json(200,profile(db.prepare('SELECT * FROM orders WHERE id=?').get(id)));
    }
    reject(404,'接口不存在');
  }catch(e){json(Number.isInteger(e.code)?e.code:500,{message:Number.isInteger(e.code)?e.message:'服务暂时无法处理请求'});}
}).listen(port,'127.0.0.1');