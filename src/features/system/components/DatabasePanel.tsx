import { Badge } from '@/shared/ui/Badge';
import type { ComponentStatus } from '../api/useSystemInfo';
import { ComponentPanel } from './ComponentPanel';
import { detailNumber, detailString, formatUptime, heartbeatTone } from './systemMetrics';
import styles from './system.module.css';

/** 서비스가 붙은 PostgreSQL 노드 (Primary/복제본 구분, DR 복제 heartbeat) */
export function DatabasePanel({ status }: { status: ComponentStatus }) {
  const lag = detailNumber(status.details, 'heartbeatLagSeconds');
  return (
    <ComponentPanel
      name="PostgreSQL"
      status={status}
      rows={[
        { label: '버전', value: detailString(status.details, 'version') },
        { label: 'DB', value: detailString(status.details, 'database') },
        {
          label: '접속 노드',
          value: (
            <span className={styles.mono}>
              {detailString(status.details, 'serverAddress') ?? '로컬 소켓'}
            </span>
          ),
        },
        {
          label: '역할',
          value: status.details.inRecovery ? (
            <Badge tone="warning">읽기 전용 복제본</Badge>
          ) : (
            <Badge tone="good">Primary</Badge>
          ),
        },
        {
          label: 'Heartbeat 경과',
          value:
            lag == null ? (
              '없음'
            ) : (
              <Badge tone={heartbeatTone(lag)}>
                {lag < 60 ? `${lag.toFixed(1)}초` : formatUptime(Math.round(lag))}
              </Badge>
            ),
        },
      ]}
    />
  );
}
