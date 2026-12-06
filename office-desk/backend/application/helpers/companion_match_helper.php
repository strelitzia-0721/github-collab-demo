<?php
function companionEligibilityQuery($a,$uid=null,$matchSlot=true){
 $sql="SELECT m.uid FROM ea_companion_members m JOIN ea_services_providers sp ON sp.id_users=m.uid AND sp.id_services=? WHERE m.kind='student' AND m.approved=1 AND m.community=? AND NOT EXISTS(SELECT 1 FROM ea_appointments x WHERE x.id_users_provider=m.uid AND (x.status IS NULL OR x.status NOT IN ('rejected','cancelled')) AND x.start_datetime<? AND x.end_datetime>?) AND NOT EXISTS(SELECT 1 FROM ea_blocked_periods b WHERE b.start_datetime<? AND b.end_datetime>?)";

 $args=[$a['id_services'],$a['community'],$a['end_datetime'],$a['start_datetime'],$a['end_datetime'],$a['start_datetime']];
 if($matchSlot){
  $sql.=" AND EXISTS(SELECT 1 FROM ea_companion_slots t WHERE t.uid=m.uid AND t.community=m.community AND TIMESTAMP(t.day,t.start)<=? AND TIMESTAMP(t.day,t.end)>=?)";
  $args[]=$a['start_datetime'];$args[]=$a['end_datetime'];
 }
 if($uid!==null){$sql.=' AND m.uid=?';$args[]=$uid;}
 return [$sql.' LIMIT 1',$args];
}

function companionMatchState($status,$urgent,$candidate){
 if($status!=='confirmed')return null;
 return !$urgent && $candidate===false?'no_candidate':'waiting';
}
function companionStatusLabel($status,$match,$expired=false){
 if($expired)return '已超过最晚开始时间';
 if($match==='no_candidate')return '暂无合适学生';
 return ['pending'=>'等待老人确认','confirmed'=>'等待学生接单','accepted'=>'已接单','rejected'=>'老人已拒绝','cancelled'=>'已取消','completed'=>'服务已完成','rescheduled'=>'已改期'][$status]??'状态待更新';
}

function companionClosureLabel($status,$closure,$fallback){
 if($status!=='accepted'||empty($closure['submittedAt']))return $fallback;
 return empty($closure['feedback'])?'等待老人确认结束':'老人已反馈问题';
}
