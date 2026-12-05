export function appointmentSummary(o) {
  const date = new Date(o.date + 'T12:00:00+08:00');
  const day = new Intl.DateTimeFormat('zh-CN', {timeZone:'Asia/Shanghai', month:'long',day:'numeric',weekday:'long'}).format(date).replace('星期',' 星期');
  const clock = time => {
    const [h,m] = time.split(':').map(Number);
    return [h<6?'凌晨':h<12?'上午':h<18?'下午':'晚上', (h%12||12)+'点'+(m===30?'半':m?m+'分':'')];
  };
  const service = o.service==='社区聊天陪伴'?'聊天':'进行'+o.service;
  if(o.bookingType==='today' && !['accepted','completed'].includes(o.status) && !o.studentName){
    const latest=o.latestStart.length>5?o.latestStart.slice(11,16):o.latestStart;
    return day+'，最晚'+clock(latest).join('')+'开始，在'+o.place+service+'，时长'+o.duration+'分钟。';
  }
  const [p,start]=clock(o.start),[q,end]=clock(o.end);
  if(o.bookingType==='today')return day+'，'+(o.studentName||'接单学生')+'预计'+p+start+'到'+o.place+'，陪伴至'+(p===q?'':q)+end+'。';
  return day+'，'+p+start+'到'+(p===q?'':q)+end+'，在'+o.place+service+'。';
}
