import { Badge } from '@/shared/ui/Badge';
import type { ComponentStatus } from '../api/useSystemInfo';
import { ComponentPanel } from './ComponentPanel';
import { detailNumber, detailString } from './systemMetrics';
import styles from './system.module.css';

/** point-command 의 보상 Stream 소비 상태 (consumer group point-ledger, ADR-0019) */
export function RewardStreamPanel({ status }: { status: ComponentStatus }) {
  const pending = detailNumber(status.details, 'pending');
  const dlq = detailNumber(status.details, 'dlqLength');
  return (
    <ComponentPanel
      name="Redis Stream (원장 반영 consumer)"
      status={status}
      rows={[
        {
          label: '컨슈머 그룹',
          value: (
            <span className={styles.mono}>{detailString(status.details, 'consumerGroup')}</span>
          ),
        },
        { label: '보상 Stream', value: detailNumber(status.details, 'streams') },
        {
          label: '보관 중 항목 (7일)',
          value: detailNumber(status.details, 'length')?.toLocaleString('ko-KR'),
        },
        {
          label: '반영 대기 (pending)',
          value:
            pending == null ? undefined : (
              <Badge tone={pending === 0 ? 'good' : 'warning'}>
                {pending.toLocaleString('ko-KR')}건
              </Badge>
            ),
        },
        {
          label: 'DLQ',
          value:
            dlq == null ? undefined : (
              <Badge tone={dlq === 0 ? 'good' : 'critical'}>{dlq.toLocaleString('ko-KR')}건</Badge>
            ),
        },
      ]}
    />
  );
}
