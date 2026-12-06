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
require_once $backend.'/application/helpers/companion_match_helper.php';
function eligible($a,$uid=null,$matchSlot=true){
 $a['community']=bookingMeta($a)['community'];
 return (bool)one(...companionEligibilityQuery($a,$uid,$matchSlot));
}
// Serialize checks on the recipient even when they have no appointments yet.
function checkRecipientTime($recipient,$start,$end,$except=0){
 $conflict=one("SELECT a.id FROM ea_companion_orders o JOIN ea_appointments a ON a.id=o.appointment WHERE o.recipient=? AND a.id<>? AND a.status IN ('pending','confirmed','accepted','rescheduled') AND a.start_datetime<? AND a.end_datetime>? LIMIT 1",[$recipient,$except,$end,$start]);
 if($conflict)fail(409,'这个时间已有预约，请换一个时间');
}
function bookingMeta($a){return json_decode($a['notes'],true)['companionship'];}
function dto($a){global $who;
 $meta=bookingMeta($a);$urgent=isset($meta['latestStart']);
 $candidate=$a['status']==='confirmed'&&!$urgent?eligible($a):null;
 $match=companionMatchState($a['status'],$urgent,$candidate);
 $expired=$urgent && in_array($a['status'],['pending','confirmed']) && $meta['latestStart']<=date('Y-m-d H:i:s');
 return ['reviews'=>$meta['reviews']??(object)[],'closure'=>$meta['closure']??null,'matchState'=>$match,'statusLabel'=>companionClosureLabel($a['status'],$meta['closure']??[],companionStatusLabel($a['status'],$match,$expired)),'recipientName'=>$meta['elder']['displayName']??$a['recipient_login'],'creatorName'=>$meta['initiator']['displayName']??$a['creator_login'],'elderDecision'=>$meta['elder']['confirmed']??null,'elderDecisionAt'=>$meta['elder']['confirmedAt']??null,'familyNote'=>in_array($who['kind'],['elder','family'],true)?($meta['familyNote']??''):'','bookingType'=>$urgent?'today':'scheduled','latestStart'=>$meta['latestStart']??null,'duration'=>$meta['duration']??null,'expired'=>$expired,'id'=>$a['hash'],'status'=>$a['status'],'service'=>$a['service'],'place'=>$a['location'],'community'=>'测试社区','date'=>substr($a['start_datetime'],0,10),'start'=>substr($a['start_datetime'],11,5),'end'=>substr($a['end_datetime'],11,5),'studentName'=>$a['student_name'],'recipient'=>$a['recipient_login'],'creator'=>$a['creator_login'],'fee'=>$a['price'],'currency'=>$a['currency'],'hasCandidate'=>$candidate];}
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
  if($who['kind']==='admin'){readfile(__DIR__.'/admin/dist/index.html');exit;}
  $html=file_get_contents($portal.(in_array($who['kind'],['admin','student'])?'student.html':$who['kind'].'.html'));
  if(in_array($who['kind'],['admin','student']))$html=str_replace('src="companion.js"','src="/desk.js"',str_replace("data-role='student'","data-role='".$who['kind']."'",$html));
  $html=str_replace('</style>','</style><link rel="stylesheet" href="/evening.css">',$html);
  $identityLink=$who['kind']==='elder'
   ? '<a class="mailbox-link" href="/identity"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3 11 12 3l9 8M5 10v11h5v-7h4v7h5V10"/></svg>家庭信箱<span id="family-inbox" aria-live="polite"></span></a>'
   : '<a href="/identity">身份与关联</a>';
  if($who['kind']==='student')$identityLink='<a class="guide-link" href="/student-guide"><span aria-hidden="true">📖</span> 服务指南</a>'.$identityLink;
  echo str_replace(['</header>','演示家庭 · 数据仅保存在当前浏览器'],[$identityLink.'<button id="signout">退出登录</button></header>','北京时间 · Easy!Appointments 联调环境'],$html);exit;
 }
 if(preg_match('~^/admin-ui/assets/([\w.-]+\.(js|css))$~D',$path,$asset)){
  requireRole('admin');header('Content-Type: '.($asset[2]==='js'?'text/javascript':'text/css'));readfile(__DIR__.'/admin/dist/assets/'.$asset[1]);exit;
 }
 if($path==='/appointment-summary.mjs'){header('Content-Type: text/javascript');readfile($portal.'appointment-summary.mjs');exit;}
 if($path==='/student-service.mjs'){header('Content-Type: text/javascript');readfile(__DIR__.'/../../student-app/service.mjs');exit;}
 if(in_array($path,['/companion.js','/companion-api.js','/desk.js'])){header('Content-Type: text/javascript');readfile($path==='/desk.js'?__DIR__.'/desk.js':$portal.basename($path));exit;}
 if(!$who)fail(401,'请登录');
 $uid=$who['uid'];$kind=$who['kind'];
 if($header=$_SERVER['HTTP_X_PAGE_ROLE']??null)if($header!==$kind)fail(412,'请重新进入当前身份首页');
 require __DIR__.'/chat.php';
 if($path==='/student-guide' && $method==='GET'){requireRole('student');readfile(__DIR__.'/student-guide.html');exit;}
 if($path==='/api/me'){
  $linked=rows('SELECT s.username,m.alias FROM ea_companion_links l JOIN ea_companion_members m ON m.uid=l.elder JOIN ea_user_settings s ON s.id_users=l.elder WHERE family=?',[$uid]);
  $svc=one("SELECT name,location,price,currency FROM ea_services WHERE name='社区聊天陪伴'");
  reply(['role'=>$kind,'username'=>$who['username'],'name'=>$who['alias'],'recipientNames'=>array_column($linked,'alias','username'),'recipients'=>array_column($linked,'username'),'service'=>$svc]);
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
  $result=[];
  foreach($all as $a){
   if(isset(bookingMeta($a)['latestStart'])){
    if($path==='/api/nearby' && $who['approved'] && $who['community']===bookingMeta($a)['community'] && one('SELECT 1 FROM ea_services_providers WHERE id_users=? AND id_services=?',[$uid,$a['id_services']]))$result[]=dto($a);
    continue;
   }
   if($path==='/api/nearby')continue;
   $canClaim=eligible($a,$uid);
   if(!$canClaim && ($path==='/api/available' || !eligible($a,$uid,false)))continue;
   $result[]=dto($a)+['canClaim'=>$canClaim,'matchReason'=>$canClaim?null:'no_slot'];
  }
  reply($result);
 }
 if($path==='/api/orders'&&!$write){$all=$kind==='student'?rows(ORDER_SELECT.' WHERE a.id_users_provider=? ORDER BY a.id DESC',[$uid]):rows(ORDER_SELECT.' WHERE o.creator=? OR o.recipient=? ORDER BY a.id DESC',[$uid,$uid]);reply(array_map('dto',$all));}
 if($path==='/api/orders'&&$write){
  requireRole('family','elder');
  $note=trim((string)($d['familyNote']??''));if(mb_strlen($note)>120)fail(400,'留言最多120字');
  $type=$d['bookingType']??'scheduled';
  if(!in_array($type,['today','scheduled'],true))fail(400,'预约类型无效');
  $urgent=$type==='today';
  if($urgent){
   $duration=$d['duration']??0;
   if(!in_array($duration,[30,60],true)||!preg_match('/^([01]\d|2[0-3]):[0-5]\d$/D',$d['latestStart']??''))fail(400,'请选择时长和最晚开始时间');
   $d['start']=$d['latestStart'];$d['end']=date('H:i',strtotime('2000-01-01 '.$d['start'])+$duration*60);
  }
  [$start,$end]=intervalInput($d);
  $rid=$d['requestId']??'';if(!is_string($rid)||!preg_match('/^[a-zA-Z0-9_-]{1,80}$/D',$rid))fail(400,'提交标识无效');
  $db->beginTransaction();one('SELECT uid FROM ea_companion_members WHERE uid=? FOR UPDATE',[$uid]);
  $existing=one(ORDER_SELECT.' WHERE o.creator=? AND o.request_id=?',[$uid,$rid]);
  if($existing){if($note!==(bookingMeta($existing)['familyNote']??'') || $urgent!==isset(bookingMeta($existing)['latestStart']) || [$existing['recipient_login'],bookingMeta($existing)['latestStart']??$existing['start_datetime'],isset(bookingMeta($existing)['latestStart'])?date('Y-m-d H:i:s',strtotime(bookingMeta($existing)['latestStart'])+bookingMeta($existing)['duration']*60):$existing['end_datetime'],$existing['service'],$existing['location']]!==[$d['recipient'],$start,$end,$d['service'],$d['place']])fail(409,'提交标识已被使用');$db->commit();reply(dto($existing));}
  if($urgent && $d['date']!==date('Y-m-d'))fail(400,'当天陪伴请选择北京时间今天');
  if($start<=date('Y-m-d H:i:s'))fail(400,'请选择未来时间');
  $target=one('SELECT id_users FROM ea_user_settings WHERE username=?',[$d['recipient']??'']);$recipient=$target['id_users']??0;
  if($recipient!=$uid&&!one('SELECT elder FROM ea_companion_links WHERE family=? AND elder=?',[$uid,$recipient]))fail(403,'只能为本人或已关联老人预约');
  one('SELECT uid FROM ea_companion_members WHERE uid=? FOR UPDATE',[$recipient]);
  checkRecipientTime($recipient,$start,$end);
  $svc=one("SELECT * FROM ea_services WHERE name='社区聊天陪伴' AND name=? AND location=?",[$d['service']??'',$d['place']??'']);if(!$svc)fail(400,'服务或社区地点无效');
  $self=$recipient==$uid;$status=$self?'confirmed':'pending';$now=date('Y-m-d H:i:s');
  $meta=['community'=>'测试社区','initiator'=>['displayName'=>$who['alias'],'relation'=>$self?'本人':'家属','at'=>$now],'elder'=>['displayName'=>one('SELECT alias FROM ea_companion_members WHERE uid=?',[$recipient])['alias'],'confirmed'=>$self?true:null,'confirmedAt'=>$self?$now:null]];
  if($note!==''){if($kind!=='family'||$self)fail(400,'仅代约时可给家人留言');$meta['familyNote']=$note;}
  if($urgent){$meta['latestStart']=$start;$meta['duration']=$duration;}
  $hash=substr(bin2hex(random_bytes(12)),0,12);
  query('INSERT INTO ea_appointments(hash,book_datetime,create_datetime,update_datetime,start_datetime,end_datetime,id_services,id_users_customer,location,status,notes) VALUES(?,NOW(),NOW(),NOW(),?,?,?,?,?,?,?)',[$hash,$start,$end,$svc['id'],$recipient,$svc['location'],$status,json_encode(['companionship'=>$meta],JSON_UNESCAPED_UNICODE)]);
  query('INSERT INTO ea_companion_orders VALUES(?,?,?,?)',[$db->lastInsertId(),$uid,$recipient,$rid]);$db->commit();reply(dto(rowByHash($hash)),201);
 }
 if($write && preg_match('~^/api/orders/([a-zA-Z0-9_-]+)/review$~D',$path,$m)){
  requireRole('family','elder');
  $stars=$d['stars']??null;$tags=$d['tags']??[];$comment=$d['comment']??'';
  $allowed=['准时到达','耐心倾听','沟通清楚','希望更准时','希望多些沟通'];
  if(!is_int($stars)||$stars<1||$stars>5||!is_array($tags)||count($tags)>5||!is_string($comment)||mb_strlen($comment)>300)fail(400,'请选择1至5星，留言最多300字');
  foreach($tags as $tag)if(!in_array($tag,$allowed,true))fail(400,'评价标签无效');
  $db->beginTransaction();
  $a=one(ORDER_SELECT.' WHERE a.hash=? FOR UPDATE',[$m[1]]);
  if(!$a||($kind==='elder'?$a['recipient']!=$uid:($a['creator']!=$uid||$a['recipient']==$uid)))fail(403,'仅本单老人或代约家属可评价');
  if($a['status']!=='completed')fail(409,'服务完成后可评价');
  $notes=json_decode($a['notes'],true);
  if(isset($notes['companionship']['reviews'][$kind]))fail(409,'您已评价过本次服务');
  $notes['companionship']['reviews'][$kind]=['stars'=>$stars,'tags'=>array_values(array_unique($tags)),'comment'=>trim($comment),'at'=>date('Y-m-d H:i:s')];
  query('UPDATE ea_appointments SET notes=?,update_datetime=NOW() WHERE id=?',[json_encode($notes,JSON_UNESCAPED_UNICODE),$a['id']]);
  $db->commit();reply(dto(rowByHash($m[1])));
 }
 if($write && preg_match('~^/api/orders/([a-zA-Z0-9_-]+)/closure$~D',$path,$m)){
  $action=$d['action']??'';
  if(!in_array($action,['submit','confirm','feedback'],true))fail(400,'请选择结束操作');
  requireRole($action==='submit'?'student':'elder');
  $db->beginTransaction();
  $a=one(ORDER_SELECT.' WHERE a.hash=? FOR UPDATE',[$m[1]]);
  if(!$a)fail(404,'未找到预约');
  if(($action==='submit'?$a['id_users_provider']:$a['recipient'])!=$uid)fail(403,'仅本单接单学生或服务对象可操作');
  $notes=json_decode($a['notes'],true);
  $closure=$notes['companionship']['closure']??[];
  $status=$a['status'];$now=date('Y-m-d H:i:s');
  if($status==='completed' && $action==='confirm' && isset($closure['completedAt'])){$db->commit();reply(dto($a));}
  if($status!=='accepted')fail(409,'仅已接单预约可以确认结束');
  if($action==='submit'){
   if($a['start_datetime']>$now)fail(409,'尚未到预约开始时间');
   $closure['submittedAt']??=$now;
  }else{
   if(empty($closure['submittedAt']))fail(409,'请等待学生提交服务结束');
   if($action==='feedback'){
    $text=$d['feedback']??null;
    if(!is_string($text)||trim($text)===''||mb_strlen($text)>300)fail(400,'请填写1至300字的问题说明');
    $closure['feedback']=trim($text);$closure['feedbackAt']=$now;
   }else{$status='completed';$closure['completedAt']=$now;}
  }
  $notes['companionship']['closure']=$closure;
  query('UPDATE ea_appointments SET status=?,notes=?,update_datetime=NOW() WHERE id=?',[$status,json_encode($notes,JSON_UNESCAPED_UNICODE),$a['id']]);
  $db->commit();reply(dto(rowByHash($m[1])));
 }
 if($write&&preg_match('~^/api/orders/([a-zA-Z0-9_-]+)/(agree|decline|claim)$~D',$path,$m)){
  $claim=$m[2]==='claim';requireRole($claim?'student':'elder');$db->beginTransaction();
  if($claim)one('SELECT uid FROM ea_companion_members WHERE uid=? FOR UPDATE',[$uid]);
  if($claim){
   $target=one('SELECT o.recipient FROM ea_companion_orders o JOIN ea_appointments a ON a.id=o.appointment WHERE a.hash=?',[$m[1]]);
   if($target)one('SELECT uid FROM ea_companion_members WHERE uid=? FOR UPDATE',[$target['recipient']]);
  }
  $a=one(ORDER_SELECT.' WHERE a.hash=? FOR UPDATE',[$m[1]]);if(!$a)fail(404,'未找到预约');
  $meta=json_decode($a['notes'],true);$now=date('Y-m-d H:i:s');$provider=null;
  if($claim){
   if($a['status']!=='confirmed')fail(409,'预约已由其他学生接单或状态已变化');
   $urgent=isset($meta['companionship']['latestStart']);
   if($urgent){
    $latest=$meta['companionship']['latestStart'];
    if($latest<=$now)fail(409,'已超过最晚开始时间');
    if(!preg_match('/^([01]\d|2[0-3]):[0-5]\d$/D',$d['arrival']??''))fail(400,'请选择预计到达时间');
    $arrival=substr($latest,0,10).' '.$d['arrival'].':00';
    if($arrival<=$now||$arrival>$latest)fail(409,'到达时间须在当前时间之后且不晚于老人要求的时间');
    $a['start_datetime']=$arrival;
    $a['end_datetime']=date('Y-m-d H:i:s',strtotime($arrival)+60*$meta['companionship']['duration']);
    checkRecipientTime($a['recipient'],$a['start_datetime'],$a['end_datetime'],$a['id']);
   }
   if($a['start_datetime']<=date('Y-m-d H:i:s')||!eligible($a,$uid,!$urgent))fail(409,'服务资格、空闲时间或排班不符合');$status='accepted';$provider=$uid;
   $meta['companionship']['student']=['displayName'=>$who['alias'],'accepted'=>true,'acceptedAt'=>$now];
  }else{
   if($a['recipient']!=$uid)fail(403,'仅关联老人可以确认');if($a['status']!=='pending')fail(409,'预约已处理');
   if(isset($meta['companionship']['latestStart']) && $m[2]==='agree' && $meta['companionship']['latestStart']<=$now)fail(409,'已超过最晚开始时间，请重新预约');
   $yes=$m[2]==='agree';$status=$yes?'confirmed':'rejected';$meta['companionship']['elder']['confirmed']=$yes;$meta['companionship']['elder']['confirmedAt']=$now;
  }
  query('UPDATE ea_appointments SET start_datetime=?,end_datetime=?,status=?,id_users_provider=?,notes=?,update_datetime=NOW() WHERE id=?',[$a['start_datetime'],$a['end_datetime'],$status,$provider,json_encode($meta,JSON_UNESCAPED_UNICODE),$a['id']]);$db->commit();reply(dto(rowByHash($m[1])));
 }
 fail(404,'接口不存在');
}catch(Throwable $e){error_log($e->getMessage());fail(500,'服务异常，请稍后重试');}