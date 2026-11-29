import { useQuery } from '@tanstack/react-query';
import { apiClient, ERROR_CODES } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

type Schemas = components['schemas'];
export type InstanceInfo = Schemas['InstanceInfo'];
export type ComponentStatus = Schemas['ComponentStatus'];
/** user-service · point-query: 인스턴스 + DB */
export type DatabaseServiceInfo = NonNullable<Schemas['DatabaseServiceSystemInfoResponse']['data']>;
/** point-command: 인스턴스 + DB + 보상 Stream 소비 상태 */
export type PointCommandInfo = NonNullable<Schemas['PointCommandSystemInfoResponse']['data']>;
export type EventServiceInfo = NonNullable<Schemas['EventSystemInfoResponse']['data']>;

/** 운영 API 를 가진 서비스 (경로 /api/system/{서비스}/**, point-infra ADR-0024) */
export type ServiceId = 'user-service' | 'point-command' | 'point-query' | 'event-service';

/** 브라우저에서 잰 왕복 시간(ms) 을 같이 돌려준다 → ALB/Gateway 를 포함한 실제 체감 지연 */
export type Probed<T> =
  | { kind: 'OK'; info: T; latencyMs: number }
  /** DR 모드: Gateway(HTTPRoute) 가 event-service 경로를 점검 응답으로 돌린다 (ADR-0004) */
  | { kind: 'MAINTENANCE'; latencyMs: number };

const POLL_MS = 5000;

/** 응답 시간을 재고, 본문이 없으면 실패로 본다 */
async function probe<T>(
  call: () => Promise<{ data?: { data?: T | null }; error?: unknown; response: Response }>,
  unreachable: string,
  maintenanceAware = false,
): Promise<Probed<T>> {
  const start = performance.now();
  const { data, error, response } = await call();
  const latencyMs = Math.round(performance.now() - start);
  if (maintenanceAware) {
    const code =
      error && typeof error === 'object' && 'code' in error ? String(error.code) : undefined;
    if (response.status === 503 && code === ERROR_CODES.EVENT_MAINTENANCE) {
      return { kind: 'MAINTENANCE', latencyMs };
    }
  }
  if (error || !data?.data) throw new Error(unreachable);
  return { kind: 'OK', info: data.data, latencyMs };
}

const poll = { refetchInterval: POLL_MS, retry: false } as const;

export function useUserServiceInfo() {
  return useQuery({
    queryKey: ['system', 'user-service'],
    queryFn: () =>
      probe<DatabaseServiceInfo>(
        () => apiClient.GET('/api/system/user/info'),
        'USER_SERVICE_UNREACHABLE',
      ),
    ...poll,
  });
}

export function usePointCommandInfo() {
  return useQuery({
    queryKey: ['system', 'point-command'],
    queryFn: () =>
      probe<PointCommandInfo>(
        () => apiClient.GET('/api/system/point-command/info'),
        'POINT_COMMAND_UNREACHABLE',
      ),
    ...poll,
  });
}

export function usePointQueryInfo() {
  return useQuery({
    queryKey: ['system', 'point-query'],
    queryFn: () =>
      probe<DatabaseServiceInfo>(
        () => apiClient.GET('/api/system/point-query/info'),
        'POINT_QUERY_UNREACHABLE',
      ),
    ...poll,
  });
}

export function useEventServiceInfo() {
  return useQuery({
    queryKey: ['system', 'event-service'],
    queryFn: () =>
      probe<EventServiceInfo>(
        () => apiClient.GET('/api/system/event/info'),
        'EVENT_SERVICE_UNREACHABLE',
        true,
      ),
    ...poll,
  });
}
