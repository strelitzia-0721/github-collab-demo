<script setup lang="ts">
import type { TableColumnsType } from 'ant-design-vue';

import { computed, onMounted, ref } from 'vue';

import { Button, Card, Empty, Input, Select, Table, Tag } from 'ant-design-vue';

interface Appointment {
  customerId: number;
  end: string;
  id: number;
  location?: string;
  notes?: string;
  providerId: number;
  serviceId: number;
  start: string;
  status: string;
}

interface Person {
  firstName: string;
  id: number;
  lastName: string;
}

interface Service {
  duration: number;
  id: number;
  name: string;
}

const loading = ref(true);
const error = ref('');
const keyword = ref('');
const statusFilter = ref<string>('all');
const appointments = ref<Appointment[]>([]);
const services = ref<Service[]>([]);
const providers = ref<Person[]>([]);
const customers = ref<Person[]>([]);

async function get<T>(path: string): Promise<T[]> {
  const res = await fetch(`/ea-api/v1/${path}`);

  if (!res.ok) {
    throw new Error(`${path} 请求失败：HTTP ${res.status}`);
  }

  return res.json();
}

async function load() {
  loading.value = true;
  error.value = '';

  try {
    const [a, s, p, c] = await Promise.all([
      get<Appointment>('appointments'),
      get<Service>('services'),
      get<Person>('providers'),
      get<Person>('customers'),
    ]);
    appointments.value = a;
    services.value = s;
    providers.value = p;
    customers.value = c;
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function personName(list: Person[], id: number): string {
  const person = list.find((item) => item.id === id);

  return person ? `${person.firstName}${person.lastName}` : `#${id}`;
}

function serviceName(id: number): string {
  return services.value.find((item) => item.id === id)?.name ?? `#${id}`;
}

const STATUS_MAP: Record<string, { color: string; label: string }> = {
  Booked: { color: 'blue', label: '已预约' },
  Cancelled: { color: 'red', label: '已取消' },
  Confirmed: { color: 'green', label: '已确认' },
  Pending: { color: 'orange', label: '待处理' },
};

function statusOf(value: string) {
  return STATUS_MAP[value] ?? { color: 'default', label: value };
}

function dayOf(value?: string): string {
  return value ? value.slice(0, 10) : '';
}

function timeOf(value?: string): string {
  return value ? value.slice(11, 16) : '';
}

const today = new Date().toISOString().slice(0, 10);

const stats = computed(() => {
  const list = appointments.value;

  return [
    {
      hint: '来自 Easy!Appointments',
      label: '全部预约',
      value: list.length,
    },
    {
      hint: '今天安排的预约',
      label: '今日预约',
      value: list.filter((item) => item.start?.slice(0, 10) === today).length,
    },
    {
      hint: '已确认或已预约',
      label: '待进行',
      value: list.filter((item) => ['Booked', 'Confirmed'].includes(item.status))
        .length,
    },
    {
      hint: '可预约的业务类型',
      label: '服务项目',
      value: services.value.length,
    },
  ];
});

const statusOptions = computed(() => [
  { label: '全部状态', value: 'all' },
  ...Array.from(new Set(appointments.value.map((item) => item.status))).map(
    (value) => ({ label: statusOf(value).label, value }),
  ),
]);

const rows = computed(() => {
  const text = keyword.value.trim().toLowerCase();

  return appointments.value
    .filter((item) => {
      const statusOk =
        statusFilter.value === 'all' || item.status === statusFilter.value;

      if (!statusOk) {
        return false;
      }

      if (!text) {
        return true;
      }

      const fields = [
        String(item.id),
        serviceName(item.serviceId),
        personName(providers.value, item.providerId),
        personName(customers.value, item.customerId),
        item.location ?? '',
        item.start,
      ];

      return fields.join(' ').toLowerCase().includes(text);
    })
    .sort((a, b) => (a.start < b.start ? 1 : -1))
    .map((item) => ({
      customer: personName(customers.value, item.customerId),
      day: dayOf(item.start),
      end: timeOf(item.end),
      id: item.id,
      key: item.id,
      location: item.location ?? '—',
      provider: personName(providers.value, item.providerId),
      service: serviceName(item.serviceId),
      start: item.start,
      status: item.status,
      time: timeOf(item.start),
    }));
});

const columns: TableColumnsType = [
  { dataIndex: 'id', key: 'id', title: '编号', width: 76 },
  { dataIndex: 'service', key: 'service', title: '服务项目', width: 180 },
  { dataIndex: 'provider', key: 'provider', title: '服务人员', width: 130 },
  { dataIndex: 'customer', key: 'customer', title: '预约人', width: 130 },
  { dataIndex: 'day', key: 'day', title: '日期', width: 120 },
  { dataIndex: 'time', key: 'time', title: '时间', width: 140 },
  { dataIndex: 'location', key: 'location', title: '地点', width: 150 },
  { dataIndex: 'status', key: 'status', title: '状态', width: 100 },
];
</script>

<template>
  <div class="app-page flex flex-col gap-4 p-5">
    <!-- 页头 -->
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-foreground m-0 text-xl font-semibold">预约管理</h1>
        <p class="text-muted-foreground mt-1 mb-0 text-sm">
          实时同步 Easy!Appointments 的预约数据，按时间倒序展示
        </p>
      </div>
      <Button :loading="loading" @click="load">刷新数据</Button>
    </div>

    <!-- 指标卡 -->
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div
        v-for="item in stats"
        :key="item.label"
        class="bg-card border-border rounded-xl border p-4 shadow-sm"
      >
        <div class="text-muted-foreground flex items-center justify-between text-sm">
          {{ item.label }}
        </div>
        <div class="text-foreground mt-2 text-2xl font-semibold">
          {{ item.value }}
        </div>
        <div class="text-muted-foreground mt-1 text-xs">{{ item.hint }}</div>
      </div>
    </div>

    <!-- 列表 -->
    <Card :bordered="false" class="shadow-sm">
      <div class="mb-3 flex flex-wrap items-center gap-2">
        <Input
          v-model:value="keyword"
          allow-clear
          class="max-w-[260px]"
          placeholder="搜索服务、人员、预约人或编号"
        />
        <Select
          v-model:value="statusFilter"
          :options="statusOptions"
          class="w-[150px]"
        />
        <span class="text-muted-foreground ml-auto text-xs">
          共 {{ rows.length }} 条记录
        </span>
      </div>

      <div v-if="error" class="text-destructive mb-3 text-sm">{{ error }}</div>

      <Table
        :columns="columns"
        :data-source="rows"
        :loading="loading"
        :pagination="{ pageSize: 10, showSizeChanger: false }"
        :scroll="{ x: 1080 }"
        size="middle"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'time'">
            <span class="text-foreground">{{ record.time }}</span>
            <span class="text-muted-foreground"> – {{ record.end }}</span>
          </template>
          <template v-else-if="column.key === 'status'">
            <Tag :color="statusOf(record.status).color">
              {{ statusOf(record.status).label }}
            </Tag>
          </template>
        </template>

        <template #emptyText>
          <Empty description="还没有预约">
            <div class="text-muted-foreground text-xs">
              可以到预约前台提交一条，或点击右上角「刷新数据」
            </div>
          </Empty>
        </template>
      </Table>
    </Card>
  </div>
</template>
