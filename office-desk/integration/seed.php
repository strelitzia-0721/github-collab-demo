<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/db.php';
if(Config::DB_NAME !== 'companion_integration')exit("Use isolated companion_integration database\n");
$db->beginTransaction();
query("UPDATE ea_settings SET value=? WHERE name='api_token' AND (value IS NULL OR value='')",[bin2hex(random_bytes(32))]);
foreach(['family'=>['家属周宁',3],'elder'=>['周奶奶',3],'studentA'=>['学生甲',2],'studentB'=>['学生乙',2],'admin'=>['演示管理员',1]] as $u=>[$alias,$role]){
 $found=one('SELECT id_users FROM ea_user_settings WHERE username=?',[$u]);
 if(!$found){
  $pw=getenv('COMPANION_TEST_PASSWORD');if(!$pw)throw new RuntimeException('Set COMPANION_TEST_PASSWORD for first initialization');
  query("INSERT INTO ea_users(first_name,last_name,email,id_roles,timezone,city) VALUES(?,'',?,?, 'Asia/Shanghai','测试社区')",[$alias,$u.'@example.invalid',$role]);$uid=$db->lastInsertId();
  query('INSERT INTO ea_user_settings(id_users,username,password,notifications) VALUES(?,?,?,0)',[$uid,$u,password_hash($pw,PASSWORD_DEFAULT)]);
 }else $uid=$found['id_users'];
 $ids[$u]=$uid;$kind=$role===2?'student':$u;
 query("INSERT IGNORE INTO ea_companion_members VALUES(?,?,?,'测试社区',?)",[$uid,$kind,$role===2?1:0,$alias]);
}
query('INSERT IGNORE INTO ea_companion_links VALUES(?,?)',[$ids['family'],$ids['elder']]);
$service=one("SELECT id FROM ea_services WHERE name='社区聊天陪伴'");
if(!$service){query("INSERT INTO ea_services(name,duration,location) VALUES('社区聊天陪伴',30,'测试社区活动室')");$sid=$db->lastInsertId();}else $sid=$service['id'];
foreach(['studentA'=>['14:00','16:00'],'studentB'=>['09:00','11:00']] as $u=>[$start,$end]){
 query('INSERT IGNORE INTO ea_services_providers VALUES(?,?)',[$ids[$u],$sid]);
 query("INSERT INTO ea_companion_slots VALUES(?,'测试社区','2026-12-05',?,?) ON DUPLICATE KEY UPDATE start=VALUES(start),end=VALUES(end)",[$ids[$u],$start,$end]);
}
$db->commit();echo "Fixtures ready\n";