<script setup lang="ts">
import { appointmentSummary } from '#/api/office/appointment-summary';
import type { TableColumnsType } from 'ant-design-vue';

import type {
  CompanionshipActor,
  CompanionshipAppointment,
} from '#/api/office/companionship';

import { computed, onMounted, ref } from 'vue';

import {
  Alert,
  Button,
  Card,
  Drawer,
  Empty,
  Input,
  Select,
  Spin,
  Table,
  Tag,
} from 'ant-design-vue';

import {
  getCompanionshipAppointmentApi,
  getCompanionshipAppointmentsApi,
} from '#/api/office/companionship';

const STATUS_META: Record<
  string,
  { color: string; label: string; order: number }
> = {
  pending: { color: 'processing', label: '等待老人确认', order: 1 },
  confirmed: { color: 'blue', label: '等待学生接单', order: 2 },
  accepted: { color: 'success', label: '已接单', order: 3 },
  rejected: { color: 'error', label: '已拒绝', order: 4 },
  cancelled: { color: 'default', label: '已取消', order: 5 },
  rescheduled: { color: 'warning', label: '已改期', order: 6 },
  completed: { color: 'default', label: '已完成', order: 7 },
};

const statusOptions = Object.entries(STATUS_META).map(([value, meta]) => ({
  label: meta.label,
  value,
}));

const loading = ref(false);
const detailLoading = ref(false);
const errorMessage = ref('');
const appointments = ref<CompanionshipAppointment[]>([]);
const total = ref(0);
const orderNo = ref('');
const status = ref<string | undefined>();
const detailOpen = ref(false);
const selectedAppointment = ref<CompanionshipAppointment>();

const detail = computed(() => selectedAppointment.value);

const columns: TableColumnsType = [
  {
    dataIndex: 'orderNo',
    fixed: 'left',
    key: 'orderNo',
    title: '订单号',
    width: 112,
  },
  {
    dataIndex: 'serviceName',
    key: 'serviceName',
    title: '服务名称',
    width: 180,
  },
  {
    dataIndex: 'community',
    key: 'community',
    title: '社区',
    width: 150,
  },
  {
    dataIndex: 'startAt',
    key: 'serviceTime',
    title: '服务起止时间',
    width: 310,
  },
  {
    dataIndex: 'elderlyDisplayName',
    key: 'elderlyDisplayName',
    title: '老人展示名',
    width: 125,
  },
  {
    dataIndex: 'statusKey',
    key: 'status',
    title: '当前状态',
    width: 110,
  },
  {
    dataIndex: 'studentDisplayName',
    key: 'studentDisplayName',
    title: '接单学生',
    width: 130,
  },
  {
    fixed: 'right',
    key: 'action',
    title: '操作',
    width: 90,
  },
];

function formatDateTime(value?: null | string): string {
  if (!value) {
    return '—';
  }

  return value.replace('T', ' ').replace(/\.\d+Z?$/, '');
}

function formatServiceTime(record: CompanionshipAppointment): string {
  if (!record.startAt || !record.endAt) return '时间待确认';
  return appointmentSummary({
    date: record.startAt.slice(0, 10), start: record.startAt.slice(11, 16), end: record.endAt.slice(11, 16),
    service: record.serviceName, place: record.place || record.community, bookingType: record.bookingType,
    latestStart: record.latestStart, duration: record.duration, status: record.statusKey, studentName: record.studentDisplayName,
  });
}

function appointmentRecord(
  record: Record<string, any>,
): CompanionshipAppointment {
  return record as CompanionshipAppointment;
}

function statusMeta(statusKey: string) {
  return (
    STATUS_META[statusKey] ?? {
      color: 'default',
      label: '未知状态',
      order: 99,
    }
  );
}

function confirmationText(value?: boolean | null): string {
  if (value === true) {
    return '已确认';
  }
  if (value === false) {
    return '已拒绝';
  }
  return '后端未记录';
}

function acceptanceText(value?: boolean | null): string {
  if (value === true) {
    return '已接单';
  }
  if (value === false) {
    return '未接单';
  }
  return '后端未记录';
}

function actorName(actor?: CompanionshipActor, fallback = '未记录'): string {
  return actor?.displayName || fallback;
}

function studentDisplayText(appointment: CompanionshipAppointment): string {
  if (appointment.studentDisplayName) {
    return appointment.studentDisplayName;
  }

  return '未接单';
}

function operationTime(value?: null | string): string {
  return value ? `${formatDateTime(value)}（后端实际时间）` : '后端未记录';
}

async function loadAppointments() {
  loading.value = true;
  errorMessage.value = '';

  try {
    const result = await getCompanionshipAppointmentsApi({
      orderNo: orderNo.value,
      status: status.value,
    });
    appointments.value = result.items;
    total.value = result.total;
  } catch (error) {
    appointments.value = [];
    total.value = 0;
    errorMessage.value =
      error instanceof Error ? error.message : '陪伴预约加载失败';
  } finally {
    loading.value = false;
  }
}

async function openDetail(record: CompanionshipAppointment) {
  selectedAppointment.value = record;
  detailOpen.value = true;
  detailLoading.value = true;

  try {
    selectedAppointment.value = await getCompanionshipAppointmentApi(
      record.orderNo,
    );
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : '预约详情加载失败';
  } finally {
    detailLoading.value = false;
  }
}

function resetFilters() {
  orderNo.value = '';
  status.value = undefined;
  void loadAppointments();
}

function customRow(record: CompanionshipAppointment) {
  return {
    class: 'cursor-pointer',
    onClick: () => void openDetail(record),
  };
}

onMounted(loadAppointments);
</script>

<template>
  <div class="p-5">
    <Card :bordered="false">
      <template #title>
        <div class="flex flex-wrap items-center gap-3">
          <span>智伴夕阳 · 陪伴预约</span>
          <Tag color="blue">只读查询</Tag>
        </div>
      </template>

      <template #extra>
        <span class="text-xs text-gray-400">
          数据源：Easy!Appointments 预约后端
        </span>
      </template>

      <Alert
        v-if="errorMessage"
        :message="errorMessage"
        class="mb-4"
        show-icon
        type="error"
      />

      <div class="mb-4 flex flex-wrap items-center gap-3">
        <Input
          v-model:value="orderNo"
          allow-clear
          placeholder="输入订单号"
          style="width: 250px"
          @press-enter="loadAppointments"
        />
        <Select
          v-model:value="status"
          :options="statusOptions"
          allow-clear
          placeholder="按状态筛选"
          style="width: 160px"
        />
        <Button type="primary" @click="loadAppointments">查询</Button>
        <Button @click="resetFilters">重置</Button>
        <span class="text-sm text-gray-500">共 {{ total }} 条</span>
      </div>

      <Table
        :columns="columns"
        :custom-row="customRow"
        :data-source="appointments"
        :loading="loading"
        :pagination="{
          pageSize: 10,
          showSizeChanger: true,
          showTotal: (count: number) => `共 ${count} 条`,
        }"
        :scroll="{ x: 1300 }"
        bordered
        row-key="orderNo"
        size="middle"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'orderNo'">
            <span class="font-medium">#{{ record.orderNo }}</span>
          </template>

          <template v-else-if="column.key === 'serviceTime'">
            {{ formatServiceTime(appointmentRecord(record)) }}
          </template>

          <template v-else-if="column.key === 'status'">
            <Tag :color="statusMeta(record.statusKey).color">
              {{ record.statusLabel || statusMeta(record.statusKey).label }}
            </Tag>
          </template>

          <template v-else-if="column.key === 'studentDisplayName'">
            {{ studentDisplayText(appointmentRecord(record)) }}
          </template>

          <template v-else-if="column.key === 'action'">
            <Button
              size="small"
              type="link"
              @click.stop="openDetail(appointmentRecord(record))"
            >
              查看详情
            </Button>
          </template>
        </template>

        <template #emptyText>
          <Empty
            description="没有找到符合条件的陪伴预约"
            :image="Empty.PRESENTED_IMAGE_SIMPLE"
          />
        </template>
      </Table>
    </Card>

    <Drawer
      v-model:open="detailOpen"
      destroy-on-close
      title="陪伴预约详情"
      width="560"
    >
      <Spin :spinning="detailLoading">
        <div v-if="detail" class="space-y-5">
          <div class="rounded-lg border border-gray-200 p-4">
            <div class="mb-3 flex items-center justify-between">
              <span class="text-lg font-semibold">
                订单 #{{ detail.orderNo }}
              </span>
              <Tag :color="statusMeta(detail.statusKey).color">
                {{ detail.statusLabel }}
              </Tag>
            </div>
            <div class="grid grid-cols-[110px_1fr] gap-y-2 text-sm">
              <span class="text-gray-500">服务名称</span>
              <span>{{ detail.serviceName }}</span>
              <span class="text-gray-500">社区</span>
              <span>{{ detail.community }}</span>
              <span class="text-gray-500">服务时段</span>
              <span>{{ formatServiceTime(detail) }}</span>
              <span class="text-gray-500">老人展示名</span>
              <span>{{ detail.elderlyDisplayName }}</span>
              <span class="text-gray-500">接单学生</span>
              <span>{{ studentDisplayText(detail) }}</span>
              <span class="text-gray-500">后端原状态</span>
              <span>{{ detail.statusRaw || '未记录' }}</span>
            </div>
          </div>

          <div>
            <h3 class="mb-3 text-base font-semibold">预约进度</h3>

            <div class="space-y-3">
              <div class="status-card">
                <div class="flex items-center justify-between">
                  <span class="font-medium">谁发起预约</span>
                  <span>{{ actorName(detail.initiator) }}</span>
                </div>
                <div class="mt-2 text-sm text-gray-500">
                  {{ detail.initiator.relation || '预约人（关系未记录）' }}
                </div>
                <div class="mt-1 text-xs text-gray-400">
                  发起时间：
                  {{ operationTime(detail.initiator.initiatedAt) }}
                </div>
              </div>

              <div class="status-card">
                <div class="flex items-center justify-between">
                  <span class="font-medium">老人是否确认</span>
                  <div class="flex items-center gap-2">
                    <span>{{ actorName(detail.elder) }}</span>
                    <Tag
                      :color="
                        detail.elder.confirmed === true
                          ? 'success'
                          : detail.elder.confirmed === false
                            ? 'error'
                            : 'default'
                      "
                    >
                      {{ confirmationText(detail.elder.confirmed) }}
                    </Tag>
                  </div>
                </div>
                <div class="mt-2 text-xs text-gray-400">
                  确认时间：{{ operationTime(detail.elder.confirmedAt) }}
                </div>
              </div>

              <div class="status-card">
                <div class="flex items-center justify-between">
                  <span class="font-medium">学生是否接单</span>
                  <div class="flex items-center gap-2">
                    <span>{{ detail.student.displayName || '尚无学生' }}</span>
                    <Tag
                      :color="
                        detail.student.accepted === true
                          ? 'success'
                          : detail.student.accepted === false
                            ? 'error'
                            : 'default'
                      "
                    >
                      {{ acceptanceText(detail.student.accepted) }}
                    </Tag>
                  </div>
                </div>
                <div class="mt-2 text-xs text-gray-400">
                  接单时间：{{ operationTime(detail.student.acceptedAt) }}
                </div>
              </div>
            </div>
          </div>

          <div class="rounded-lg border border-dashed border-gray-200 p-4">
            <h3 class="mb-2 text-sm font-semibold">后端操作时间</h3>
            <div
              class="grid grid-cols-[110px_1fr] gap-y-2 text-xs text-gray-500"
            >
              <span>预约提交</span>
              <span>{{ formatDateTime(detail.operationTimes.bookedAt) }}</span>
              <span>记录创建</span>
              <span>{{ formatDateTime(detail.operationTimes.createdAt) }}</span>
              <span>记录更新</span>
              <span>{{ formatDateTime(detail.operationTimes.updatedAt) }}</span>
            </div>
          </div>

          <div v-if="detail.note" class="text-sm text-gray-600">
            <span class="text-gray-400">备注：</span>{{ detail.note }}
          </div>

          <div class="text-xs text-gray-400">
            接口契约：{{ detail.contractVersion }} · 数据源：
            {{ detail.dataSource }}
          </div>
        </div>
      </Spin>
    </Drawer>
  </div>
</template>

<style scoped>
.status-card {
  padding: 16px;
  color: var(--ant-color-text, inherit);
  background: transparent;
  border: 1px solid var(--ant-color-border-secondary, #d9d9d9);
  border-radius: 8px;
}
</style>
