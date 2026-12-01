<script setup lang="ts">
import type { TableColumnsType } from 'ant-design-vue';

import { computed, onMounted, ref } from 'vue';

import { Card, Table } from 'ant-design-vue';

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

onMounted(async () => {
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
});

function personName(list: Person[], id: number): string {
  const person = list.find((item) => item.id === id);
  return person ? `${person.firstName}${person.lastName}` : `#${id}`;
}

function serviceName(id: number): string {
  return services.value.find((item) => item.id === id)?.name ?? `#${id}`;
}

const rows = computed(() =>
  appointments.value.map((item) => ({
    key: item.id,
    id: item.id,
    start: item.start,
    end: item.end?.slice(11),
    service: serviceName(item.serviceId),
    provider: personName(providers.value, item.providerId),
    customer: personName(customers.value, item.customerId),
    location: item.location ?? '',
    status: item.status,
  })),
);

const columns: TableColumnsType = [
  { dataIndex: 'id', key: 'id', title: 'ID', width: 60 },
  { dataIndex: 'start', key: 'start', title: '开始时间', width: 170 },
  { dataIndex: 'end', key: 'end', title: '结束', width: 90 },
  { dataIndex: 'service', key: 'service', title: '服务项目' },
  { dataIndex: 'provider', key: 'provider', title: '服务人员', width: 140 },
  { dataIndex: 'customer', key: 'customer', title: '预约人', width: 120 },
  { dataIndex: 'location', key: 'location', title: '地点', width: 160 },
  { dataIndex: 'status', key: 'status', title: '状态', width: 100 },
];
</script>

<template>
  <div class="p-5">
    <Card :bordered="false" title="预约管理（Easy!Appointments 实时数据）">
      <div v-if="error" class="mb-4 text-red-500">{{ error }}</div>
      <Table
        :columns="columns"
        :data-source="rows"
        :loading="loading"
        :pagination="false"
        :scroll="{ x: 1200 }"
        bordered
        size="middle"
      >
        <template #emptyText>
          <div class="py-8 text-gray-400">
            还没有预约。可以到 http://localhost:8080 前台或 EA 后台创建一条。
          </div>
        </template>
      </Table>
    </Card>
  </div>
</template>