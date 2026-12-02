# --- build ---
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# --- runtime (non-root, 8080) ---
# API 라우팅(/api/**)은 클러스터의 Gateway(HTTPRoute)가 담당 → 이 컨테이너는 정적 파일만 서빙
FROM nginxinc/nginx-unprivileged:1.27-alpine
# 베이스 태그가 오래돼 OS 패키지(brotli·openssl)에 CRITICAL CVE 가 있다 → 빌드 시 Alpine 보안 패치를 받는다 (#14)
#   1.30-alpine 으로 올리면 nginx 패키지 자체 CVE 가 남는다(nginx.org 패키지라 apk upgrade 로 안 고쳐짐, 1.30.7 에서 수정)
#   TODO(#14): nginx-unprivileged 1.30.7+ alpine 이 나오면 지원되는 stable 로 이동
USER root
RUN apk upgrade --no-cache
USER 101
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
