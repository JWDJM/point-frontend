import { useMutation } from '@tanstack/react-query';
import { apiClient } from '@/shared/api/client';
import type { ServiceId } from './useSystemInfo';

export type LoadBalanceTarget = ServiceId;

export interface LoadBalanceSample {
  instance: string;
  latencyMs: number;
  ok: boolean;
}

const CONCURRENCY = 4;

/** 서비스별 whoami (/api/system/{서비스}/whoami, ADR-0024) */
const WHOAMI: Record<LoadBalanceTarget, () => ReturnType<typeof apiClient.GET>> = {
  'user-service': () => apiClient.GET('/api/system/user/whoami'),
  'point-command': () => apiClient.GET('/api/system/point-command/whoami'),
  'point-query': () => apiClient.GET('/api/system/point-query/whoami'),
  'event-service': () => apiClient.GET('/api/system/event/whoami'),
};

async function whoami(target: LoadBalanceTarget): Promise<LoadBalanceSample> {
  const start = performance.now();
  const { data } = await WHOAMI[target]();
  const latencyMs = Math.round(performance.now() - start);
  const instance = data?.data?.instance;
  return instance
    ? { instance, latencyMs, ok: true }
    : { instance: '(실패)', latencyMs, ok: false };
}

/**
 * whoami 를 n번 호출해 어떤 Pod 이 응답했는지 모은다.
 * ALB/K8s Service 는 요청 단위로 분산하므로 Pod 가 2개 이상이면 응답 인스턴스가 섞여 나와야 정상.
 */
export function useLoadBalanceTest() {
  return useMutation({
    mutationFn: async ({ target, count }: { target: LoadBalanceTarget; count: number }) => {
      const samples: LoadBalanceSample[] = [];
      let next = 0;
      const worker = async () => {
        while (next < count) {
          next += 1;
          samples.push(
            await whoami(target).catch(() => ({ instance: '(실패)', latencyMs: 0, ok: false })),
          );
        }
      };
      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, count) }, worker));
      return samples;
    },
  });
}
