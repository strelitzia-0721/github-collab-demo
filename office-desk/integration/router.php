<?php
require __DIR__.'/db.php';
header('Cache-Control: no-store');
session_name('zb_four_roles');
session_set_cookie_params(['httponly'=>true,'samesite'=>'Strict','path'=>'/']);
session_start();
function reply($value,$status=200){http_response_code($status);header('Content-Type: application/json; charset=utf-8');echo json_encode($value,JSON_UNESCAPED_UNICODE);exit;}
function fail($status,$msg){global $db;if($db->inTransaction())$db->rollBack();reply(['message'=>$msg],$status);}
function requireRole(...$roles){global $who;if(!in_array($who['kind'],$roles,true))fail(403,'当前账号没有操作权限');}
function intervalInput($d){
 foreach(['date','start','end'] as $k)if(!is_string($d[$k]??null))fail(400,'请选择日期与起止时间');
 $day=DateTimeImmutable::createFromFormat('!Y-m-d',$d['date']);
 if(!$day||$day->format('Y-m-d')!==$d['date']||!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/D',$d['start'])||!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/D',$d['end'])||$d['start']>=$d['end'])fail(400,'结束时间须晚于开始时间');
 return [$d['date'].' '.$d['start'].':00',$d['date'].' '.$d['end'].':00'];
}
const ORDER_SELECT="SELECT a.*,o.creator,o.recipient,cu.username creator_login,ru.username recipient_login,s.name service,s.price,s.currency,m.alias student_name FROM ea_appointments a JOIN ea_companion_orders o ON o.appointment=a.id JOIN ea_user_settings cu ON cu.id_users=o.creator JOIN ea_user_settings ru ON ru.id_users=o.recipient JOIN ea_services s ON s.id=a.id_services LEFT JOIN ea_companion_members m ON m.uid=a.id_users_provider ";
function eligible($a,$uid=null,$matchSlot=true){
 $sql="SELECT m.uid FROM ea_companion_members m JOIN ea_services_providers sp ON sp.id_users=m.uid AND sp.id_services=? WHERE m.kind='student' AND m.approved=1 AND m.community=? AND NOT EXISTS(SELECT 1 FROM ea_appointments x WHERE x.id_users_provider=m.uid AND (x.status IS NULL OR x.status NOT IN ('rejected','cancelled')) AND x.start_datetime<? AND x.end_datetime>?) AND NOT EXISTS(SELECT 1 FROM ea_blocked_periods b WHERE b.start_datetime<? AND b.end_datetime>?)";
 $meta=json_decode($a['notes'],true)['companionship'];
 $args=[$a['id_services'],$meta['community'],$a['end_datetime'],$a['start_datetime'],$a['end_datetime'],$a['start_datetime']];
 if($matchSlot){
  $sql.=" AND EXISTS(SELECT 1 FROM ea_companion_slots t WHERE t.uid=m.uid AND t.community=m.community AND TIMESTAMP(t.day,t.start)<=? AND TIMESTAMP(t.day,t.end)>=?)";
  $args[]=$a['start_datetime'];$args[]=$a['end_datetime'];
 }
 if($uid!==null){$sql.=' AND m.uid=?';$args[]=$uid;}
 return (bool)one($sql.' LIMIT 1',$args);
}
function dto($a){return ['id'=>$a['hash'],'status'=>$a['status'],'service'=>$a['service'],'place'=>$a['location'],'community'=>'测试社区','date'=>substr($a['start_datetime'],0,10),'start'=>substr($a['start_datetime'],11,5),'end'=>substr($a['end_datetime'],11,5),'studentName'=>$a['student_name'],'recipient'=>$a['recipient_login'],'creator'=>$a['creator_login'],'fee'=>$a['price'],'currency'=>$a['currency'],'hasCandidate'=>$a['status']==='confirmed'?eligible($a):null];}
function rowByHash($hash){return one(ORDER_SELECT.' WHERE a.hash=?',[$hash]);}
try{
 $path=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH);$method=$_SERVER['REQUEST_METHOD'];$write=$method==='POST';$d=[];
 if($write){
  if(!in_array($_SERVER['HTTP_ORIGIN']??'',array_filter(['http://'.$_SERVER['HTTP_HOST'],getenv('COMPANION_PUBLIC_ORIGIN')]),true)||!str_starts_with($_SERVER['CONTENT_TYPE']??'','application/json'))fail(403,'请求来源无效');
  $d=json_decode(file_get_contents('php://input'),true);if(!is_array($d))fail(400,'请求格式错误');
 }
 $who=one('SELECT m.*,s.username,u.id_roles FROM ea_companion_members m JOIN ea_user_settings s ON s.id_users=m.uid JOIN ea_users u ON u.id=m.uid WHERE uid=?',[$_SESSION['uid']??0]);
 require __DIR__.'/identity.php';
 if($path==='/api/login'&&$write){
  $u=one('SELECT s.id_users,s.password,m.kind FROM ea_user_settings s JOIN ea_companion_members m ON m.uid=s.id_users WHERE s.username=?',[$d['username']??'']);
  if(!$u||!password_verify($d['password']??'',$u['password']))fail(401,'账号或密码错误');
  session_regenerate_id(true);$_SESSION['uid']=$u['id_users'];reply(['role'=>$u['kind'],'home'=>'/'.$u['kind'].'.html']);
 }
 if($path==='/api/logout'&&$write){session_destroy();reply((object)[]);}
 session_write_close();
 if($path==='/evening.css'){header('Content-Type: text/css');readfile(__DIR__.'/evening.css');exit;}
 $portal=__DIR__.'/../portal/';
 if(in_array($path,['/','/family.html','/elder.html','/student.html','/admin.html','/office/appointments'])){
  if(!$who){if($path!=='/'){header('Location: /');exit;}echo str_replace('</form>','<p><a href="/identity">注册新账号</a></p></form>',str_replace('</style>','</style><link rel="stylesheet" href="/evening.css">',file_get_contents($portal.'companion-entry.html')));exit;}
  $home='/'.$who['kind'].'.html';if($path!==$home && !($path==='/office/appointments'&&$who['kind']==='admin')){header('Location: '.$home);exit;}
  if($who['kind']==='admin'){echo str_replace('<main','<a href="/identity">学生认证审核</a><main',file_get_contents(__DIR__.'/admin/dist/index.html'));exit;}
  $html=file_get_contents($portal.(in_array($who['kind'],['admin','student'])?'student.html':$who['kind'].'.html'));
  if(in_array($who['kind'],['admin','student']))$html=str_replace('src="companion.js"','src="/desk.js"',str_replace("data-role='student'","data-role='".$who['kind']."'",$html));
  $html=str_replace('</style>','</style><link rel="stylesheet" href="/evening.css">',$html);
  echo str_replace(['</header>','演示家庭 · 数据仅保存在当前浏览器'],['<a href="/identity">身份与关联</a><button id="signout">退出登录</button></header>','北京时间 · Easy!Appointments 联调环境'],$html);exit;
 }
 if(preg_match('~^/admin-ui/assets/([\w.-]+\.(js|css))$~D',$path,$asset)){
  requireRole('admin');header('Content-Type: '.($asset[2]==='js'?'text/javascript':'text/css'));readfile(__DIR__.'/admin/dist/assets/'.$asset[1]);exit;
 }
 if($path==='/student-service.mjs'){header('Content-Type: text/javascript');readfile(__DIR__.'/../../student-app/service.mjs');exit;}
 if(in_array($path,['/companion.js','/companion-api.js','/desk.js'])){header('Content-Type: text/javascript');readfile($path==='/desk.js'?__DIR__.'/desk.js':$portal.basename($path));exit;}
 if(!$who)fail(401,'请登录');
 $uid=$who['uid'];$kind=$who['kind'];
 if($header=$_SERVER['HTTP_X_PAGE_ROLE']??null)if($header!==$kind)fail(412,'请重新进入当前身份首页');
 if($path==='/api/me'){
  $linked=rows('SELECT s.username FROM ea_companion_links l JOIN ea_user_settings s ON s.id_users=l.elder WHERE family=?',[$uid]);
  $svc=one("SELECT name,location,price,currency FROM ea_services WHERE name='社区聊天陪伴'");
  reply(['role'=>$kind,'username'=>$who['username'],'name'=>$who['alias'],'recipients'=>array_column($linked,'username'),'service'=>$svc]);
 }
 if(preg_match('~^/(?:ea-)?api/v1/companionship/appointments(?:/[a-zA-Z0-9_-]+)?$~D',$path)&&$method==='GET'){
  requireRole('admin');if((int)$who['id_roles']!==1)fail(403,'需要管理员权限');
  $token=one("SELECT value FROM ea_settings WHERE name='api_token' ORDER BY id DESC LIMIT 1");
  $_SERVER['HTTP_AUTHORIZATION']='Bearer '.$token['value'];$_SERVER['REQUEST_URI']=preg_replace('~^/ea-api~','/api',$_SERVER['REQUEST_URI']);$_SERVER['SCRIPT_NAME']='/index.php';chdir($backend);require 'index.php';exit;
 }
 if($path==='/api/slots'){
  requireRole('student');if($write){intervalInput($d);if(($d['community']??'')!==$who['community'])fail(400,'请选择已审核的服务社区');
   $db->beginTransaction();one('SELECT uid FROM ea_companion_members WHERE uid=? FOR UPDATE',[$uid]);query('INSERT INTO ea_companion_slots VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE start=VALUES(start),end=VALUES(end)',[$uid,$d['community'],$d['date'],$d['start'],$d['end']]);$db->commit();}
  reply(rows('SELECT community,day date,LEFT(start,5) start,LEFT(end,5) end FROM ea_companion_slots WHERE uid=? ORDER BY day',[$uid]));
 }
 if(in_array($path,['/api/nearby','/api/available'],true)&&$method==='GET'){
  requireRole('student');
  $all=rows(ORDER_SELECT." WHERE a.status='confirmed' AND a.start_datetime>NOW() ORDER BY a.start_datetime");
  reply(array_values(array_map('dto',array_filter($all,fn($a)=>eligible($a,$uid,$path==='/api/available')))));
 }
 if($path==='/api/orders'&&!$write){$all=$kind==='student'?rows(ORDER_SELECT.' WHERE a.id_users_provider=? ORDER BY a.id DESC',[$uid]):rows(ORDER_SELECT.' WHERE o.creator=? OR o.recipient=? ORDER BY a.id DESC',[$uid,$uid]);reply(array_map('dto',$all));}
 if($path==='/api/orders'&&$write){
  requireRole('family','elder');[$start,$end]=intervalInput($d);
  $rid=$d['requestId']??'';if(!is_string($rid)||!preg_match('/^[a-zA-Z0-9_-]{1,80}$/D',$rid))fail(400,'提交标识无效');
  $db->beginTransaction();one('SELECT uid FROM ea_companion_members WHERE uid=? FOR UPDATE',[$uid]);
  $existing=one(ORDER_SELECT.' WHERE o.creator=? AND o.request_id=?',[$uid,$rid]);
  if($existing){if([$existing['recipient_login'],$existing['start_datetime'],$existing['end_datetime'],$existing['service'],$existing['location']]!==[$d['recipient'],$start,$end,$d['service'],$d['place']])fail(409,'提交标识已被使用');$db->commit();reply(dto($existing));}
  if($start<=date('Y-m-d H:i:s'))fail(400,'请选择未来时间');
  $target=one('SELECT id_users FROM ea_user_settings WHERE username=?',[$d['recipient']??'']);$recipient=$target['id_users']??0;
  if($recipient!=$uid&&!one('SELECT elder FROM ea_companion_links WHERE family=? AND elder=?',[$uid,$recipient]))fail(403,'只能为本人或已关联老人预约');
  $svc=one("SELECT * FROM ea_services WHERE name='社区聊天陪伴' AND name=? AND location=?",[$d['service']??'',$d['place']??'']);if(!$svc)fail(400,'服务或社区地点无效');
  $self=$recipient==$uid;$status=$self?'confirmed':'pending';$now=date('Y-m-d H:i:s');
  $meta=['community'=>'测试社区','initiator'=>['displayName'=>$who['alias'],'relation'=>$self?'本人':'家属','at'=>$now],'elder'=>['displayName'=>one('SELECT alias FROM ea_companion_members WHERE uid=?',[$recipient])['alias'],'confirmed'=>$self?true:null,'confirmedAt'=>$self?$now:null]];
  $hash=substr(bin2hex(random_bytes(12)),0,12);
  query('INSERT INTO ea_appointments(hash,book_datetime,create_datetime,update_datetime,start_datetime,end_datetime,id_services,id_users_customer,location,status,notes) VALUES(?,NOW(),NOW(),NOW(),?,?,?,?,?,?,?)',[$hash,$start,$end,$svc['id'],$recipient,$svc['location'],$status,json_encode(['companionship'=>$meta],JSON_UNESCAPED_UNICODE)]);
  query('INSERT INTO ea_companion_orders VALUES(?,?,?,?)',[$db->lastInsertId(),$uid,$recipient,$rid]);$db->commit();reply(dto(rowByHash($hash)),201);
 }
 if($write&&preg_match('~^/api/orders/([a-zA-Z0-9_-]+)/(agree|decline|claim)$~D',$path,$m)){
  $claim=$m[2]==='claim';requireRole($claim?'student':'elder');$db->beginTransaction();
  if($claim)one('SELECT uid FROM ea_companion_members WHERE uid=? FOR UPDATE',[$uid]);
  $a=one(ORDER_SELECT.' WHERE a.hash=? FOR UPDATE',[$m[1]]);if(!$a)fail(404,'未找到预约');
  $meta=json_decode($a['notes'],true);$now=date('Y-m-d H:i:s');$provider=null;
  if($claim){
   if($a['status']!=='confirmed')fail(409,'预约已由其他学生接单或状态已变化');
   if($a['start_datetime']<=date('Y-m-d H:i:s')||!eligible($a,$uid,($d['source']??'')!=='nearby'))fail(409,'服务资格、空闲时间或排班不符合');$status='accepted';$provider=$uid;
   $meta['companionship']['student']=['displayName'=>$who['alias'],'accepted'=>true,'acceptedAt'=>$now];
  }else{
   if($a['recipient']!=$uid)fail(403,'仅关联老人可以确认');if($a['status']!=='pending')fail(409,'预约已处理');
   $yes=$m[2]==='agree';$status=$yes?'confirmed':'rejected';$meta['companionship']['elder']['confirmed']=$yes;$meta['companionship']['elder']['confirmedAt']=$now;
  }
  query('UPDATE ea_appointments SET status=?,id_users_provider=?,notes=?,update_datetime=NOW() WHERE id=?',[$status,$provider,json_encode($meta,JSON_UNESCAPED_UNICODE),$a['id']]);$db->commit();reply(dto(rowByHash($m[1])));
 }
 fail(404,'接口不存在');
}catch(Throwable $e){error_log($e->getMessage());fail(500,'服务异常，请稍后重试');}