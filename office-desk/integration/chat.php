<?php
if(preg_match('~^/(chat|api/chat)/([a-f0-9]{12})$~D',$path,$route)){
 $order=rowByHash($route[2]);
 if(!$order || $order['status']!=='accepted' || !(($kind==='elder' && $order['recipient']==$uid) || ($kind==='student' && $order['id_users_provider']==$uid)))fail(403,'仅本单老人和接单学生可在接单后联系');
 if($route[1]==='chat' && $method==='GET'){readfile(__DIR__.'/chat.html');exit;}
 if($route[1]!=='api/chat')fail(405,'请求方式无效');
 if($write){
  $body=$d['body']??null;$key=$d['requestId']??'';
  if(!is_string($body)||trim($body)===''||mb_strlen($body)>500||!is_string($key)||!preg_match('/^[a-zA-Z0-9-]{12,64}$/D',$key))fail(400,'请输入1至500字的消息');
  query("INSERT INTO ea_companion_messages(appointment,sender,request_id,body) SELECT id,?,?,? FROM ea_appointments WHERE id=? AND status='accepted' AND id_users_provider=? ON DUPLICATE KEY UPDATE request_id=VALUES(request_id)",[$uid,$key,trim($body),$order['id'],$order['id_users_provider']]);
 }elseif($method!=='GET')fail(405,'请求方式无效');
 $items=rows('SELECT id,sender,body,sent_at FROM ea_companion_messages WHERE appointment=? AND id>? ORDER BY id LIMIT 100',[$order['id'],max(0,(int)($_GET['after']??0))]);
 foreach($items as &$item){$item['mine']=$item['sender']==$uid;unset($item['sender']);}unset($item);
 reply(['peer'=>$kind==='elder'?$order['student_name']:bookingMeta($order)['elder']['displayName'],'items'=>$items]);
}
