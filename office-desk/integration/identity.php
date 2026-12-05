<?php
function elderLinkCode($elder){
 while(true){
  $existing=one('SELECT code FROM ea_companion_link_codes WHERE elder=?',[$elder]);
  if($existing)return $existing['code'];
  $code=strtoupper(bin2hex(random_bytes(5)));
  if(query('INSERT IGNORE INTO ea_companion_link_codes(elder,code) VALUES(?,?)',[$elder,$code])->rowCount())return $code;
 }
}
function saveCard($name,$encoded){
 $pic=is_string($encoded)&&strlen($encoded)<2800000?base64_decode($encoded,true):false;
 $info=$pic?@getimagesizefromstring($pic):false;
 if(!$info||$info[2]!==IMAGETYPE_JPEG||strlen($pic)>2097152)fail(400,'请选择 2 MB 以内的 JPG 学生证照片');
 query('REPLACE INTO ea_companion_cards VALUES(?,?)',[$name,$pic]);
}
if($path==='/api/student-card' && !$write){
 if(!$who||$who['kind']!=='admin'||(int)$who['id_roles']!==1)fail(403,'仅管理员可查看学生证');
 $row=one('SELECT photo FROM ea_companion_cards WHERE username=?',[$_GET['username']??'']);if(!$row)fail(404,'尚未提交学生证');
 header('Content-Type: image/jpeg');header('X-Content-Type-Options: nosniff');echo $row['photo'];exit;
}
if ($path==='/identity' && !$write){readfile(__DIR__.((($who['kind']??'')==='admin')?'/admin/dist/index.html':'/identity.html'));exit;}
if ($path==='/api/register' && $write){
 if($who)fail(409,'请先退出当前账号');
 $name=trim($d['username']??'');$pw=$d['password']??'';$kind=$d['role']??'';$proof=trim($d['verification']??'');
 if(!preg_match('/^[A-Za-z][A-Za-z0-9_]{3,31}$/D',$name)||strlen($pw)<8||strlen($pw)>72||!in_array($kind,['elder','family','student'],true))fail(400,'账号需为4至32位字母、数字或下划线，密码需为8至72字节');
 if($kind==='student'&&(!$proof||mb_strlen($proof)>160||($d['community']??'')!=='测试社区'))fail(400,'请填写学校名称，并选择服务社区');
 $db->beginTransaction();
 if(!query('INSERT IGNORE INTO ea_companion_signups VALUES(?,?)',[$name,$kind==='student'?$proof:''])->rowCount()||one('SELECT id_users FROM ea_user_settings WHERE username=?',[$name]))fail(409,'账号已存在');
 if($kind==='student')saveCard($name,$d['card']??null);
 query("INSERT INTO ea_users(first_name,last_name,email,id_roles,timezone,city) VALUES(?,'',?,?,'Asia/Shanghai','测试社区')",[$name,$name.'@example.invalid',$kind==='student'?2:3]);$id=$db->lastInsertId();
 query('INSERT INTO ea_user_settings(id_users,username,password,notifications) VALUES(?,?,?,0)',[$id,$name,password_hash($pw,PASSWORD_DEFAULT)]);
 query("INSERT INTO ea_companion_members VALUES(?,?,0,'测试社区',?)",[$id,$kind,$name]);
 $db->commit();session_regenerate_id(true);$_SESSION['uid']=$id;reply(['home'=>'/'.$kind.'.html'],201);
}
if($path==='/api/identity'){
 if(!$who)fail(401,'请登录');$id=$who['uid'];$kind=$who['kind'];
 if($write){
  $name=$d['username']??'';
  if($kind==='family'){
   if(isset($d['code'])){
    $code=strtoupper(trim((string)$d['code']));
    $elder=preg_match('/^[A-F0-9]{10}$/D',$code)?one("SELECT m.uid FROM ea_companion_link_codes c JOIN ea_companion_members m ON m.uid=c.elder WHERE c.code=? AND m.kind='elder'",[$code]):null;
    if(!$elder)fail(404,'关联码无效，请与老人核对');
   }else $elder=one("SELECT uid FROM ea_companion_members m JOIN ea_user_settings s ON s.id_users=m.uid WHERE username=? AND kind='elder'",[$name]);if(!$elder)fail(404,'未找到老人账号');
   if(one('SELECT family FROM ea_companion_links WHERE family=? AND elder=?',[$id,$elder['uid']]))fail(409,'已经关联');
   query('INSERT IGNORE INTO ea_companion_invites VALUES(?,?)',[$id,$elder['uid']]);
  }elseif($kind==='elder'){
   $db->beginTransaction();$family=one('SELECT i.family FROM ea_companion_invites i JOIN ea_user_settings s ON s.id_users=i.family WHERE elder=? AND username=? FOR UPDATE',[$id,$name]);if(!$family)fail(404,'申请已处理');
   if($d['accept']===true)query('INSERT IGNORE INTO ea_companion_links VALUES(?,?)',[$family['family'],$id]);query('DELETE FROM ea_companion_invites WHERE family=? AND elder=?',[$family['family'],$id]);$db->commit();
  }elseif($kind==='student' && !$who['approved']){
   $db->beginTransaction();
   if(one('SELECT approved FROM ea_companion_members WHERE uid=? FOR UPDATE',[$id])['approved'])fail(409,'认证已通过');
   saveCard($who['username'],$d['card']??null);
   $db->commit();
  }elseif($kind==='admin' && (int)$who['id_roles']===1){
   $db->beginTransaction();$student=one("SELECT m.uid FROM ea_companion_members m JOIN ea_user_settings s ON s.id_users=m.uid WHERE username=? AND kind='student' AND approved=0 FOR UPDATE",[$name]);if(!$student)fail(404,'没有待审核申请');
   if(!is_bool($d['accept']??null))fail(400,'请选择通过或退回');
   if(!query('DELETE FROM ea_companion_cards WHERE username=?',[$name])->rowCount())fail(409,'请等待学生提交学生证');
   if($d['accept']){query('UPDATE ea_companion_members SET approved=1 WHERE uid=?',[$student['uid']]);query("INSERT IGNORE INTO ea_services_providers SELECT ?,id FROM ea_services WHERE name='社区聊天陪伴'",[$student['uid']]);}
   $db->commit();
  }else fail(403,'没有处理权限');
 }
 $items=match($kind){
 'elder'=>rows('SELECT s.username FROM ea_companion_invites i JOIN ea_user_settings s ON s.id_users=i.family WHERE elder=?',[$id]),
 'admin'=>rows("SELECT s.username,t.verification,m.community FROM ea_companion_members m JOIN ea_user_settings s ON s.id_users=m.uid JOIN ea_companion_signups t ON t.username COLLATE utf8mb4_unicode_ci=s.username JOIN ea_companion_cards c ON c.username=t.username WHERE kind='student' AND approved=0 ORDER BY s.username"),
 'family'=>rows('SELECT s.username FROM ea_companion_invites i JOIN ea_user_settings s ON s.id_users=i.elder WHERE family=?',[$id]),default=>[]};
 reply(['linkCode'=>$kind==='elder'?elderLinkCode($id):null,'role'=>$kind,'approved'=>(bool)$who['approved'],'hasCard'=>$kind==='student' && (bool)one('SELECT username FROM ea_companion_cards WHERE username=?',[$who['username']]),'items'=>$items]);
}