import type { Tone } from '@/shared/ui/Badge';

export type ComponentState = 'UP' | 'DOWN' | 'DISABLED' | 'UNKNOWN' | 'MAINTENANCE';

export function statusTone(status: ComponentState | undefined): Tone {
  switch (status) {
    case 'UP':
      return 'good';
    case 'DOWN':
      return 'critical';
    case 'MAINTENANCE':
      return 'warning';
    case 'DISABLED':
      return 'neutral';
    default:
      return 'neutral';
  }
}

export const STATUS_LABEL: Record<ComponentState, string> = {
  UP: '정상',
  DOWN: '장애',
  DISABLED: '비활성',
  UNKNOWN: '확인 불가',
  MAINTENANCE: '점검 (DR)',
};

/** 최근 n개만 유지하는 시계열 버퍼 */
export function pushSample<T>(samples: readonly T[], next: T, max = 30): T[] {
  const out = [...samples, next];
  return out.length > max ? out.slice(out.length - max) : out;
}

export interface InstanceCount {
  instance: string;
  count: number;
}

/** 부하 분산 테스트 결과: 응답한 인스턴스별 횟수 (많은 순, 같으면 이름순) */
export function countByInstance(instances: readonly string[]): InstanceCount[] {
  const map = new Map<string, number>();
  for (const i of instances) map.set(i, (map.get(i) ?? 0) + 1);
  return [...map.entries()]
    .map(([instance, count]) => ({ instance, count }))
    .sort((a, b) => b.count - a.count || a.instance.localeCompare(b.instance));
}

export function formatUptime(seconds: number): string {
  if (seconds < 60) return `${seconds}초`;
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m}분`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 ${m % 60}분`;
  return `${Math.floor(h / 24)}일 ${h % 24}시간`;
}

/** "n초 전" 형식. 미래 시각(시계 오차)은 "방금" */
export function formatAgo(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return '없음';
  const diff = Math.floor((now - new Date(iso).getTime()) / 1000);
  if (diff < 5) return '방금';
  return `${formatUptime(diff)} 전`;
}

/** DR 복제 지연(heartbeat lag) 판정 — RPO 목표 5초 */
export function heartbeatTone(lagSeconds: number | null | undefined): Tone {
  if (lagSeconds == null) return 'neutral';
  if (lagSeconds <= 5) return 'good';
  if (lagSeconds <= 30) return 'warning';
  return 'critical';
}

export type ServiceReach = 'LOADING' | 'OK' | 'ERROR' | 'MAINTENANCE';

export interface TopologyInput {
  user: ServiceReach;
  pointCommand: ServiceReach;
  pointQuery: ServiceReach;
  event: ServiceReach;
  /** 각 서비스가 본 DB 상태 (응답한 서비스의 값만 넘긴다) */
  userDb?: string;
  commandDb?: string;
  queryDb?: string;
  /** point-command 가 본 보상 Stream(Redis) 상태 */
  commandStream?: string;
  /** event-service 가 본 Redis 상태 */
  redis?: string;
}

export type TopologyNode =
  'browser' | 'gateway' | 'user' | 'pointCommand' | 'pointQuery' | 'event' | 'database' | 'redis';

const asState = (s: string | undefined): ComponentState =>
  s === 'UP' || s === 'DOWN' || s === 'DISABLED' ? s : 'UNKNOWN';

/** 서비스 4개(ADR-0024)의 상태 API 결과로 전체 구성도의 노드 상태를 만든다 */
export function deriveTopology(t: TopologyInput): Record<TopologyNode, ComponentState> {
  const service = (r: ServiceReach): ComponentState =>
    r === 'OK' ? 'UP' : r === 'ERROR' ? 'DOWN' : r === 'MAINTENANCE' ? 'MAINTENANCE' : 'UNKNOWN';
  const reaches = [t.user, t.pointCommand, t.pointQuery, t.event];
  const reached = reaches.some((r) => r === 'OK' || r === 'MAINTENANCE');
  const allFailed = reaches.every((r) => r === 'ERROR');

  // DB: 응답한 서비스 중 하나라도 DB 에 붙었으면 DB 는 살아 있다 (나머지의 DOWN 은 그 서비스 쪽 문제일 수 있다).
  // 응답이 끊긴 서비스의 (이전) 점검 값은 쓰지 않는다.
  const dbSeen = [
    t.user === 'OK' ? t.userDb : undefined,
    t.pointCommand === 'OK' ? t.commandDb : undefined,
    t.pointQuery === 'OK' ? t.queryDb : undefined,
  ].map(asState);
  const database: ComponentState = dbSeen.includes('UP')
    ? 'UP'
    : dbSeen.includes('DOWN')
      ? 'DOWN'
      : 'UNKNOWN';

  // Redis 는 판정·보상 기록 측(event-service) 점검을 우선, 없으면 Stream 소비 측(point-command) 점검 결과 (ADR-0019).
  // DR 에서는 둘 다 Redis 를 쓰지 않는다 → DISABLED
  const eventRedis = t.event === 'OK' ? t.redis : undefined;
  const commandStream = t.pointCommand === 'OK' ? t.commandStream : undefined;
  const redis = eventRedis
    ? asState(eventRedis)
    : commandStream
      ? asState(commandStream)
      : t.event === 'MAINTENANCE'
        ? 'DISABLED'
        : 'UNKNOWN';

  return {
    browser: 'UP',
    gateway: reached ? 'UP' : allFailed ? 'DOWN' : 'UNKNOWN',
    user: service(t.user),
    pointCommand: service(t.pointCommand),
    pointQuery: service(t.pointQuery),
    event: service(t.event),
    database,
    redis,
  };
}

/** OpenAPI 의 details 는 자유 형식 → 안전하게 꺼낸다 */
export function detailString(
  details: Record<string, unknown> | undefined,
  key: string,
): string | undefined {
  const v = details?.[key];
  return v == null ? undefined : String(v);
}

export function detailNumber(
  details: Record<string, unknown> | undefined,
  key: string,
): number | undefined {
  const v = details?.[key];
  return typeof v === 'number' ? v : undefined;
}
