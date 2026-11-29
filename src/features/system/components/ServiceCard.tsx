import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { Badge } from '@/shared/ui/Badge';
import { Card } from '@/shared/ui/Card';
import type { InstanceInfo, Probed } from '../api/useSystemInfo';
import { useLatencyHistory } from '../hooks/useLatencyHistory';
import { InstanceSummary } from './InstanceSummary';
import { LatencySparkline } from './LatencySparkline';
import styles from './system.module.css';

interface Props<T extends { instance: InstanceInfo }> {
  title: string;
  subtitle: string;
  query: UseQueryResult<Probed<T>>;
  /** 응답이 없을 때 무엇이 멈추는지 */
  downMessage: string;
  children: (info: T) => ReactNode;
}

/** 서비스 상태 카드 공통 틀 — 응답·지연·DR 배지, 인스턴스 요약, 지연 추이. 구성요소 패널은 children */
export function ServiceCard<T extends { instance: InstanceInfo }>({
  title,
  subtitle,
  query,
  downMessage,
  children,
}: Props<T>) {
  const { data, isLoading, isError, dataUpdatedAt } = query;
  const samples = useLatencyHistory(data?.latencyMs, dataUpdatedAt);
  // 폴링 실패 시 이전 data 가 남아 있어도 "정상" 으로 그리지 않는다
  const info = !isError && data?.kind === 'OK' ? data.info : undefined;

  const head = (
    <div className={styles.serviceHead}>
      {isError ? (
        <Badge tone="critical">응답 없음</Badge>
      ) : info ? (
        <Badge tone="good">정상 · {data?.latencyMs}ms</Badge>
      ) : (
        <Badge tone="neutral">확인 중</Badge>
      )}
      {info?.instance.drMode && <Badge tone="warning">DR 모드</Badge>}
    </div>
  );

  return (
    <Card title={title} subtitle={subtitle} action={head}>
      {isLoading && <p className={styles.hint}>상태 조회 중…</p>}
      {isError && (
        <div className={styles.down} role="alert">
          연결할 수 없음 — {downMessage}
        </div>
      )}
      {info && (
        <>
          <InstanceSummary instance={info.instance} />
          <div className={styles.components}>{children(info)}</div>
          <LatencySparkline samples={samples} />
        </>
      )}
    </Card>
  );
}
