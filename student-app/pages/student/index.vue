<template><view class="screen">
<text class="title">学生服务台</text>
<picker :range="users" :value="users.indexOf(user)" @change="switchUser"><view>本机演示账号：学生{{ user }} ▾</view></picker>
<view class="tabs"><button v-for="name in tabs" :key="name" size="mini" @click="tab=name">{{name}}</button></view>
<view class="card" v-if="tab===tabs[0]">
<text>服务社区</text><input v-model="slot.community" placeholder="输入社区名称"/>
<picker mode="date" :value="slot.date" @change="slot.date=$event.detail.value">日期　{{slot.date}}</picker>
<picker mode="time" :value="slot.start" @change="slot.start=$event.detail.value">开始　{{slot.start}}</picker>
<picker mode="time" :value="slot.end" @change="slot.end=$event.detail.value">结束　{{slot.end}}</picker>
<button @click="save">保存空闲时间</button></view>
<view v-else-if="visibleOrder" class="card">
<text class="title">{{order.name}}</text><view>{{order.community}} · {{order.place}}</view>
<view>{{order.date}}　{{order.start}}—{{order.end}}</view>
<view>预计报酬：待配置</view><view>订单号：{{order.id}}</view>
<button v-if="tab===tabs[1]" :disabled="busy" @click="claim">接单</button>
</view><view v-else class="card"><text>{{tab===tabs[1]?'当前时段暂无可接预约':'暂无已接预约'}}</text>
<button v-if="tab===tabs[1]" @click="tab=tabs[0]">修改空闲时间</button></view></view></template>
<script>
import {order,eligible,snapshot,saveSlot,accept} from '../../service.mjs'
const tabs=['我的空闲时间','可接预约','我已接的预约']
export default {
 data(){return {users:['甲','乙'],user:'甲',tabs,tab:tabs[0],slot:{},state:snapshot(),order,busy:false}},
 computed:{visibleOrder(){return this.tab===tabs[1]? !this.state.owner && eligible(this.state.slots[this.user],order):this.state.owner===this.user}},
 onShow(){this.refresh()},
 methods:{
 refresh(){this.state=snapshot();this.slot={...this.state.slots[this.user]}},
 switchUser(e){this.user=this.users[e.detail.value];this.refresh()},
 tell(title){uni.showToast({title,icon:'none'})},
 save(){try{saveSlot(this.user,this.slot);this.refresh();this.tell('已保存')}catch(e){this.tell(e.message)}},
 claim(){if(this.busy)return;this.busy=true
 uni.showModal({title:'确认接单？',content:order.date+' '+order.start+'—'+order.end+' '+order.place,
 success:res=>{if(!res.confirm)return;try{accept(this.user);this.tab=tabs[2];this.tell('接单成功')}catch(e){this.tell(e.message)}},
 complete:()=>{this.busy=false;this.refresh()}})}
 }}
</script>
<style>.screen{padding:32rpx}.title{display:block;font-size:44rpx;font-weight:bold;margin-bottom:24rpx}.tabs{display:flex;flex-wrap:wrap;margin:24rpx 0}.card{padding:32rpx;background:white;border-radius:20rpx;line-height:1.9}picker,input{padding:14rpx 0;border-bottom:1px solid #d2ded7}</style>
