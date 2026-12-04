export const order = { id:'ZY-1205-01', name:'社区聊天陪伴', community:'测试社区', place:'测试社区活动室', date:'2026-12-05', start:'15:00', end:'15:30' }
export function eligible(slot, item) {
  return !!slot && slot.community === item.community && slot.date === item.date && slot.start <= item.start && slot.end >= item.end
}
const key = 'zhiban-student-demo-v1'
export function snapshot() {
  return uni.getStorageSync(key) || { slots: {
    甲:{community:order.community,date:order.date,start:'14:00',end:'16:00'},
    乙:{community:order.community,date:order.date,start:'09:00',end:'11:00'}
  }, owner:null }
}
export function saveSlot(user,slot) {
  if (!slot.community.trim() || !slot.date || !slot.start || !slot.end || slot.start >= slot.end) throw Error('请填写社区和日期，结束时间须晚于开始时间')
  const state = snapshot()
  state.slots[user] = {...slot,community:slot.community.trim()}
  uni.setStorageSync(key,state)
}
export function accept(user) {
  const state = snapshot()
  if (state.owner) throw Error('预约已被接走')
  if (!eligible(state.slots[user],order)) throw Error('空闲时间或社区不匹配')
  state.owner = user
  uni.setStorageSync(key,state)
}
