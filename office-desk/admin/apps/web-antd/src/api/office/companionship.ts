export interface CompanionshipOperationTimes {
  bookedAt?: null | string;
  createdAt?: null | string;
  updatedAt?: null | string;
}

export interface CompanionshipActor {
  accepted?: boolean | null;
  acceptedAt?: null | string;
  confirmed?: boolean | null;
  confirmedAt?: null | string;
  displayName?: null | string;
  initiatedAt?: null | string;
  relation?: string;
}

export interface CompanionshipAppointment {
  place?: string;
  bookingType?: string;
  duration?: number;
  latestStart?: string;
  community: string;
  contractVersion: string;
  dataSource: string;
  elder: CompanionshipActor;
  elderlyDisplayName: string;
  endAt?: null | string;
  initiator: CompanionshipActor;
  note?: null | string;
  operationTimes: CompanionshipOperationTimes;
  orderNo: string;
  recommendedStudentDisplayName?: null | string;
  serviceName: string;
  startAt?: null | string;
  statusKey: string;
  statusLabel: string;
  statusRaw: string;
  student: CompanionshipActor;
  studentDisplayName?: null | string;
}

export interface CompanionshipAppointmentListResult {
  contractVersion: string;
  dataSource: string;
  items: CompanionshipAppointment[];
  total: number;
}

export interface CompanionshipAppointmentQuery {
  orderNo?: string;
  status?: string;
}

async function get<T>(
  path: string,
  params?: Record<string, string>,
): Promise<T> {
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== '') {
      query.set(key, value);
    }
  }

  const queryString = query.toString();
  const response = await fetch(
    `/ea-api/v1/${path}${queryString ? `?${queryString}` : ''}`,
  );

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      payload?.message ?? `${path} 请求失败：HTTP ${response.status}`,
    );
  }

  return payload as T;
}

export async function getCompanionshipAppointmentsApi(
  params: CompanionshipAppointmentQuery = {},
) {
  return get<CompanionshipAppointmentListResult>('companionship/appointments', {
    ...(params.orderNo ? { orderNo: params.orderNo.trim() } : {}),
    ...(params.status ? { status: params.status } : {}),
  });
}

export async function getCompanionshipAppointmentApi(orderNo: string) {
  return get<CompanionshipAppointment>(
    `companionship/appointments/${encodeURIComponent(orderNo)}`,
  );
}
