# point-frontend

금융 포인트 플랫폼 웹 프론트엔드 — React 18 + Vite + TypeScript

- 설계 문서·ADR: [point-infra/docs](https://github.com/ZZGG2/point-infra/tree/main/docs)
- API 계약: `point-backend/api/openapi.yaml` → `npm run gen:api` 로 타입 생성

## 로컬 실행
```bash
npm install
npm run dev               # http://localhost:5173  (백엔드 core-service 8080 · event-service 8081 · point-command 8082 · point-query 8083 이 떠 있어야 함)
npm run gen:api           # point-backend 가 형제 폴더에 있어야 함 (다른 경로: npx openapi-typescript <path> -o src/shared/api/schema.d.ts)
```

| 스크립트 | 내용 |
|---|---|
| `lint` / `typecheck` / `test` / `build` | CI 와 동일 |
| `gen:api` | OpenAPI → `src/shared/api/schema.d.ts` |

## 로컬 연결 방식
- `vite.config.ts` proxy (운영 HTTPRoute 경로 규칙과 동일, CORS 불필요 — point-infra ADR-0024)
  | 경로 | 포트 |
  |---|---|
  | `/api/events/**` | event-service `:8081` |
  | `/api/points/use`, `/api/system/point-command/**` | point-command `:8082` |
  | `/api/points/**`, `/api/health`, `/api/system/point-query/**` | point-query `:8083` |
  | `/api/system/user/**` | core-service `:8080` (운영 API) |
  | `/api/system/event/**` | event-service `:8081` (운영 API) |
  | 그 외 `/api/**` | core-service `:8080` |
- 인증: `/login`, `/signup`. access token 은 메모리에만(`src/shared/auth/session.ts`), refresh token 은 HttpOnly 쿠키. 새로고침 시 쿠키로 복원, 401 이면 재발급 후 1회 재시도 (`src/shared/api/client.ts`)
- 로컬 데모 계정: `demo1~5@point.local` / `demo1234!`

## 구조
```
src/
  app/        Router, QueryClient
  pages/      라우트 화면 (조립만)
  features/   auth · asset · point · event · cs  ({api, components, hooks})
  shared/     api 클라이언트(생성 타입), 공통 UI
```

## 배포 / DR
`main` 머지 → 검사·빌드 → **web 컨테이너 이미지**(`Dockerfile`, 공식 nginx stable 을 uid 101 비루트로)를 **ECR + Artifact Registry 에 이중 푸시** → point-infra 에 태그 bump PR → ArgoCD 가 EKS(평시)·GKE(DR)에 `web` 파드로 배포 (ADR-0015).
AWS 장애 시 같은 이미지가 GKE 에서 뜨고, Route 53 이 도메인을 GCP Gateway 로 전환하므로 화면·API 가 같은 출처(`/api/**`)로 그대로 동작한다.
DR 중 이벤트 API는 `503 EVENT_MAINTENANCE` → 점검 배너 표시 (`features/event/components/MaintenanceBanner.tsx`).
