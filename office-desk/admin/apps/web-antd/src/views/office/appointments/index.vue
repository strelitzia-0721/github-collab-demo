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
    throw new Error(`${path} 璇锋眰澶辫触锛欻TTP ${res.status}`);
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
  { dataIndex: 'start', key: 'start', title: '寮€濮嬫椂闂?, width: 170 },
  { dataIndex: 'end', key: 'end', title: '缁撴潫', width: 90 },
  { dataIndex: 'service', key: 'service', title: '鏈嶅姟椤圭洰' },
  { dataIndex: 'provider', key: 'provider', title: '鏈嶅姟浜哄憳', width: 140 },
  { dataIndex: 'customer', key: 'customer', title: '棰勭害浜?, width: 120 },
  { dataIndex: 'location', key: 'location', title: '鍦扮偣', width: 160 },
  { dataIndex: 'status', key: 'status', title: '鐘舵€?, width: 100 },
];
</script>

<template>
  <div class="p-5">
    <Card :bordered="false" title="棰勭害绠＄悊锛圗asy!Appointments 瀹炴椂鏁版嵁锛?>
      <div v-if="error" class="mb-4 text-red-500">{{ error }}</div>
      <Table
        :columns="columns"
        :data-source="rows"
        :loading="loading"
        :pagination="false"
        bordered
        size="middle"
        :scroll="{ x: 1200 }"
      >
        <template #emptyText>
          <div class="py-8 text-gray-400">
            杩樻病鏈夐绾︺€傚彲浠ュ埌 http://localhost:8080 鍓嶅彴鎴?EA 鍚庡彴鍒涘缓涓€鏉°€?          </div>
        </template>
      </Table>
    </Card>
  </div>
</template>