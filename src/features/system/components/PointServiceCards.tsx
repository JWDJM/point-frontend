import { usePointCommandInfo, usePointQueryInfo, useUserServiceInfo } from '../api/useSystemInfo';
import { DatabasePanel } from './DatabasePanel';
import { RewardStreamPanel } from './RewardStreamPanel';
import { ServiceCard } from './ServiceCard';

/** DB 를 쓰는 서비스 3개 (point-infra ADR-0024). event-service 는 EventServiceCard */
export function UserServiceCard() {
  return (
    <ServiceCard
      title="user-service"
      subtitle="회원 · 로그인 · 토큰 · :8080"
      query={useUserServiceInfo()}
      downMessage="로그인·회원가입 중단 (기존 토큰으로 포인트 조회·사용은 가능)"
    >
      {(info) => <DatabasePanel status={info.database} />}
    </ServiceCard>
  );
}

export function PointCommandCard() {
  return (
    <ServiceCard
      title="point-command"
      subtitle="포인트 사용 · 보상 적립 · :8082"
      query={usePointCommandInfo()}
      downMessage="포인트 사용 중단, 이벤트 보상은 Stream 에 쌓였다가 복구 후 반영"
    >
      {(info) => (
        <>
          <DatabasePanel status={info.database} />
          <RewardStreamPanel status={info.rewardStream} />
        </>
      )}
    </ServiceCard>
  );
}

export function PointQueryCard() {
  return (
    <ServiceCard
      title="point-query"
      subtitle="잔액 · 내역 · 원장 집계 · :8083"
      query={usePointQueryInfo()}
      downMessage="잔액·내역 조회 중단 (점검 화면 판단용 /api/health 도 이 서비스)"
    >
      {(info) => <DatabasePanel status={info.database} />}
    </ServiceCard>
  );
}
