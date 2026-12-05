<script setup>
import { onMounted, ref } from 'vue';
import { Alert, Button, Card, Drawer, Empty, Space, Table, Tag } from 'ant-design-vue';

const applicants = ref([]);
const selected = ref(null);
const busy = ref(false);
const error = ref('');
const result = ref('');
const columns = [
  { title: '学生账号', dataIndex: 'username' },
  { title: '学校名称', dataIndex: 'verification' },
  { title: '服务社区', dataIndex: 'community' },
  { title: '审核状态', key: 'status' },
  { title: '操作', key: 'action' },
];

async function request(options) {
  const response = await fetch('/api/identity', options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || '读取申请失败');
  return data;
}

async function load() {
  busy.value = true;
  error.value = '';
  try { applicants.value = (await request()).items; }
  catch (e) { error.value = e.message; }
  finally { busy.value = false; }
}

async function decide(accept) {
  if (busy.value || !selected.value) return;
  busy.value = true;
  error.value = result.value = '';
  try {
    const username = selected.value.username;
    const data = await request({ method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({username, accept}) });
    applicants.value = data.items;
    selected.value = null;
    result.value = username + (accept ? ' 已通过认证' : ' 已退回补交学生证');
  } catch (e) { error.value = e.message; }
  finally { busy.value = false; }
}
onMounted(load);
</script>
<template>
  <Card :bordered="false">
    <template #title>智伴夕阳 · 学生注册审核　<Tag color="blue">待审核 {{ applicants.length }}</Tag></template>
    <template #extra><Button :loading="busy" @click="load">刷新</Button></template>
    <Alert v-if="error && !selected" type="error" show-icon :message="error" />
    <Alert v-if="result" type="success" show-icon :message="result" />
    <Table row-key="username" :columns="columns" :data-source="applicants" :loading="busy" :scroll="{ x: 620 }">
      <template #emptyText><Empty description="暂无待审核申请" /></template>
      <template #bodyCell="{column, record}">
        <Tag v-if="column.key==='status'" color="processing">待审核</Tag>
        <Button v-if="column.key==='action'" type="link" @click="selected=record">查看申请</Button>
      </template>
    </Table>
  </Card>
  <Drawer title="学生注册资料" :open="!!selected" width="min(480px, 100vw)" @close="selected=null">
    <template v-if="selected">
      <p>学生账号　{{ selected.username }}</p><p>学校名称　{{ selected.verification }}</p>
      <p>服务社区　{{ selected.community }}</p>
      <img :src="'/api/student-card?username='+encodeURIComponent(selected.username)" alt="申请人提交的学生证照片" style="width:100%;margin:12px 0 24px">
      <Alert v-if="error" type="error" :message="error" show-icon />
      <Space wrap><Button type="primary" :disabled="busy" @click="decide(true)">通过认证</Button>
      <Button :disabled="busy" @click="decide(false)">退回补交学生证</Button></Space>
    </template>
  </Drawer>
</template>
