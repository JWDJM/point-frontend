import { Card } from '@/shared/ui/Card';
import {
  useEventServiceInfo,
  usePointCommandInfo,
  usePointQueryInfo,
  useUserServiceInfo,
} from '../api/useSystemInfo';
import { MapNode } from './MapNode';
import {
  deriveTopology,
  STATUS_LABEL,
  type ServiceReach,
  type TopologyNode,
} from './systemMetrics';
import styles from './system.module.css';

// 서비스 4개를 세로로 (point-infra ADR-0024). 노드 높이 62, 간격 10
const NODES: Record<TopologyNode, { x: number; y: number; title: string; sub: string }> = {
  browser: { x: 16, y: 128, title: '브라우저', sub: 'React SPA' },
  gateway: { x: 196, y: 128, title: 'ALB / Gateway', sub: '로컬: Vite proxy' },
  user: { x: 396, y: 20, title: 'user-service', sub: '/api/auth · /api/users' },
  pointCommand: { x: 396, y: 92, title: 'point-command', sub: '/api/points/use' },
  pointQuery: { x: 396, y: 164, title: 'point-query', sub: '/api/points · /api/health' },
  event: { x: 396, y: 236, title: 'event-service', sub: '/api/events/**' },
  database: { x: 640, y: 92, title: 'PostgreSQL', sub: 'RDS / Cloud SQL' },
  redis: { x: 640, y: 236, title: 'Redis', sub: 'ElastiCache · Lua · Stream' },
};

interface Edge {
  d: string;
  from: TopologyNode;
  to: TopologyNode;
  async?: boolean;
  label?: { x: number; y: number; text: string };
}

const EDGES: Edge[] = [
  { d: 'M166 159 L196 159', from: 'browser', to: 'gateway' },
  { d: 'M346 150 C372 150 370 51 396 51', from: 'gateway', to: 'user' },
  { d: 'M346 156 C372 156 370 123 396 123', from: 'gateway', to: 'pointCommand' },
  { d: 'M346 162 C372 162 370 195 396 195', from: 'gateway', to: 'pointQuery' },
  { d: 'M346 168 C372 168 370 267 396 267', from: 'gateway', to: 'event' },
  { d: 'M546 51 C592 51 596 106 640 106', from: 'user', to: 'database' },
  {
    d: 'M546 123 L640 123',
    from: 'pointCommand',
    to: 'database',
    label: { x: 554, y: 116, text: '원장 쓰기' },
  },
  {
    d: 'M546 195 C592 195 596 140 640 140',
    from: 'pointQuery',
    to: 'database',
    label: { x: 586, y: 186, text: '읽기 전용' },
  },
  {
    d: 'M546 267 L640 267',
    from: 'event',
    to: 'redis',
    label: { x: 552, y: 284, text: 'Lua 판정 + 기록' },
  },
  {
    d: 'M700 236 C700 196 590 176 546 140',
    from: 'redis',
    to: 'pointCommand',
    async: true,
    label: { x: 652, y: 214, text: 'Stream 소비 → 원장' },
  },
];

const reach = (q: { isError: boolean; data?: { kind: string } }): ServiceReach =>
  q.isError ? 'ERROR' : q.data ? (q.data.kind as ServiceReach) : 'LOADING';

/** 요청이 실제로 흐르는 경로와 각 구간의 실시간 상태 */
export function ArchitectureMap() {
  const user = useUserServiceInfo();
  const command = usePointCommandInfo();
  const query = usePointQueryInfo();
  const evt = useEventServiceInfo();
  // 폴링이 실패해도 TanStack Query 는 이전 data 를 유지한다 → 에러 중에는 이전 점검 값을 쓰지 않는다
  const ok = <T,>(q: { isError: boolean; data?: { kind: string; info?: T } }) =>
    !q.isError && q.data?.kind === 'OK' ? q.data.info : undefined;
  const userInfo = ok(user);
  const commandInfo = ok(command);
  const queryInfo = ok(query);
  const evtInfo = ok(evt);

  const states = deriveTopology({
    user: reach(user),
    pointCommand: reach(command),
    pointQuery: reach(query),
    event: reach(evt),
    userDb: userInfo?.database.status,
    commandDb: commandInfo?.database.status,
    queryDb: queryInfo?.database.status,
    commandStream: commandInfo?.rewardStream.status,
    redis: evtInfo?.redis.status,
  });

  const ids = Object.keys(NODES) as TopologyNode[];
  const summary = ids.map((n) => `${NODES[n].title} ${STATUS_LABEL[states[n]]}`).join(', ');

  return (
    <Card title="구성도">
      <div className={styles.mapWrap}>
        <svg
          className={styles.map}
          viewBox="0 10 806 296"
          role="img"
          aria-label={`구성도: ${summary}`}
        >
          <defs>
            <marker
              id="arrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M0 0 L10 5 L0 10 z" fill="var(--muted)" />
            </marker>
            <marker
              id="arrow-broken"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M0 0 L10 5 L0 10 z" fill="var(--critical)" />
            </marker>
          </defs>
          {EDGES.map((e) => {
            const broken = states[e.from] === 'DOWN' || states[e.to] === 'DOWN';
            const cls = [
              styles.mapEdge,
              e.async && styles.mapEdgeAsync,
              broken && styles.mapEdgeBroken,
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <g key={e.d}>
                <path
                  d={e.d}
                  className={cls}
                  markerEnd={broken ? 'url(#arrow-broken)' : 'url(#arrow)'}
                />
                {e.label && (
                  <text className={styles.mapEdgeLabel} x={e.label.x} y={e.label.y}>
                    {e.label.text}
                  </text>
                )}
              </g>
            );
          })}
          {ids.map((id) => (
            <MapNode key={id} {...NODES[id]} state={states[id]} />
          ))}
        </svg>
      </div>
      <div className={styles.legend}>
        <span className={styles.legendItem}>
          <span className={styles.swatchLine} /> 동기 호출
        </span>
        <span className={styles.legendItem}>
          <span className={styles.swatchDashed} /> 비동기 (Redis Stream)
        </span>
        <span>테두리 색 = 상태 · 빨간 화살표 = 끊긴 구간</span>
      </div>
    </Card>
  );
}
