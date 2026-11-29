import {
  countByInstance,
  deriveTopology,
  detailNumber,
  detailString,
  formatAgo,
  formatUptime,
  heartbeatTone,
  pushSample,
  statusTone,
} from './systemMetrics';

describe('countByInstance', () => {
  it('인스턴스별 응답 횟수를 많은 순으로 센다', () => {
    expect(countByInstance(['pod-b', 'pod-a', 'pod-b', 'pod-c', 'pod-a', 'pod-b'])).toEqual([
      { instance: 'pod-b', count: 3 },
      { instance: 'pod-a', count: 2 },
      { instance: 'pod-c', count: 1 },
    ]);
  });

  it('빈 입력은 빈 결과', () => {
    expect(countByInstance([])).toEqual([]);
  });
});

describe('pushSample', () => {
  it('최대 개수를 넘으면 오래된 것부터 버린다', () => {
    expect(pushSample([1, 2, 3], 4, 3)).toEqual([2, 3, 4]);
  });

  it('원본 배열은 바꾸지 않는다', () => {
    const src = [1];
    pushSample(src, 2);
    expect(src).toEqual([1]);
  });
});

describe('formatUptime / formatAgo', () => {
  it.each([
    [42, '42초'],
    [125, '2분'],
    [3720, '1시간 2분'],
    [90000, '1일 1시간'],
  ])('%i초 → %s', (sec, text) => {
    expect(formatUptime(sec)).toBe(text);
  });

  it('경과 시간', () => {
    const now = Date.parse('2026-11-06T10:00:00Z');
    expect(formatAgo('2026-11-06T09:59:30Z', now)).toBe('30초 전');
    expect(formatAgo('2026-11-06T10:00:01Z', now)).toBe('방금');
    expect(formatAgo(null, now)).toBe('없음');
  });
});

describe('상태 색 판정', () => {
  it('구성요소 상태', () => {
    expect(statusTone('UP')).toBe('good');
    expect(statusTone('DOWN')).toBe('critical');
    expect(statusTone('MAINTENANCE')).toBe('warning');
    expect(statusTone('DISABLED')).toBe('neutral');
  });

  it('heartbeat 지연은 RPO 목표(5초) 기준', () => {
    expect(heartbeatTone(1.2)).toBe('good');
    expect(heartbeatTone(12)).toBe('warning');
    expect(heartbeatTone(120)).toBe('critical');
    expect(heartbeatTone(null)).toBe('neutral');
  });
});

describe('deriveTopology', () => {
  const allOk = {
    user: 'OK',
    pointCommand: 'OK',
    pointQuery: 'OK',
    event: 'OK',
    userDb: 'UP',
    commandDb: 'UP',
    queryDb: 'UP',
    commandStream: 'UP',
    redis: 'UP',
  } as const;

  it('모두 정상', () => {
    expect(deriveTopology(allOk)).toEqual({
      browser: 'UP',
      gateway: 'UP',
      user: 'UP',
      pointCommand: 'UP',
      pointQuery: 'UP',
      event: 'UP',
      database: 'UP',
      redis: 'UP',
    });
  });

  it('DR 모드: event-service 는 점검, 보상 Stream 은 비활성 → Redis 비활성, DB 는 정상', () => {
    const t = deriveTopology({
      ...allOk,
      event: 'MAINTENANCE',
      commandStream: 'DISABLED',
      redis: undefined,
    });
    expect(t.event).toBe('MAINTENANCE');
    expect(t.redis).toBe('DISABLED');
    expect(t.database).toBe('UP');
    expect(t.gateway).toBe('UP');
  });

  it('한 서비스라도 DB 에 붙었으면 DB 는 정상 — 다른 서비스의 DOWN 은 그 서비스 문제', () => {
    const t = deriveTopology({ ...allOk, userDb: 'DOWN', commandDb: 'DOWN' });
    expect(t.database).toBe('UP');
  });

  it('응답한 서비스가 모두 DB 장애를 보면 DB 장애', () => {
    const t = deriveTopology({
      ...allOk,
      userDb: 'DOWN',
      commandDb: 'DOWN',
      queryDb: 'DOWN',
    });
    expect(t.database).toBe('DOWN');
  });

  it('DB 를 쓰는 서비스가 모두 죽으면 DB 상태는 알 수 없고 Redis 는 event-service 점검 값을 쓴다', () => {
    const t = deriveTopology({
      ...allOk,
      user: 'ERROR',
      pointCommand: 'ERROR',
      pointQuery: 'ERROR',
      redis: 'DOWN',
    });
    expect(t.user).toBe('DOWN');
    expect(t.pointQuery).toBe('DOWN');
    expect(t.database).toBe('UNKNOWN');
    expect(t.redis).toBe('DOWN');
  });

  it('Redis 는 event-service 점검을 우선하고, 응답이 끊긴 서비스의 점검 값은 쓰지 않는다', () => {
    expect(deriveTopology({ ...allOk, redis: 'DOWN' }).redis).toBe('DOWN');
    expect(deriveTopology({ ...allOk, event: 'ERROR', redis: 'DOWN' }).redis).toBe('UP');
    expect(
      deriveTopology({ ...allOk, event: 'ERROR', pointCommand: 'ERROR', redis: 'UP' }).redis,
    ).toBe('UNKNOWN');
  });

  it('네 서비스 모두 응답이 없을 때만 게이트웨이부터 의심', () => {
    const down = {
      user: 'ERROR',
      pointCommand: 'ERROR',
      pointQuery: 'ERROR',
      event: 'ERROR',
    } as const;
    expect(deriveTopology(down).gateway).toBe('DOWN');
    expect(deriveTopology({ ...down, pointQuery: 'OK' }).gateway).toBe('UP');
    expect(deriveTopology({ ...down, pointQuery: 'LOADING' }).gateway).toBe('UNKNOWN');
  });
});

describe('details 접근', () => {
  const d = { version: '16.4', lag: 3, inRecovery: false };
  it('문자열/숫자를 안전하게 꺼낸다', () => {
    expect(detailString(d, 'version')).toBe('16.4');
    expect(detailString(d, 'inRecovery')).toBe('false');
    expect(detailString(d, 'missing')).toBeUndefined();
    expect(detailNumber(d, 'lag')).toBe(3);
    expect(detailNumber(d, 'version')).toBeUndefined();
  });
});
