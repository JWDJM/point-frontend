# --- build ---
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# --- runtime (non-root, 8080) ---
# API 라우팅(/api/**)은 클러스터의 Gateway(HTTPRoute)가 담당 → 이 컨테이너는 정적 파일만 서빙
# 공식 nginx 이미지 + 비루트 설정을 직접 한다 (#35)
#   nginxinc/nginx-unprivileged 는 2026-10-19 이후 갱신이 멈춰 stable 이 1.30.6 이다 (nginx 패키지 CRITICAL CVE, 1.30.7 에서 수정).
#   공식 nginx:1.30-alpine 은 1.30.8 (2026-11-25). 1.30 태그라 stable 패치가 나오면 다시 빌드할 때 따라간다
FROM nginx:1.30-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
# - apk upgrade: nginx 릴리스 사이에 나온 Alpine 보안 패치 (#14)
# - 비루트 실행 설정 — nginx-unprivileged 의 Dockerfile 과 같은 내용:
#   user 지시어 제거(비루트는 바꿀 수 없음), pid·임시 디렉터리를 /tmp 로, 캐시 디렉터리를 uid 101(nginx) 이 쓸 수 있게
# - 마지막에 바뀐 설정을 확인하고 nginx -t 로 문법 검사 (sed 가 조용히 안 맞으면 빌드 실패)
#   nginx -t 가 root 로 만든 /tmp/nginx.pid·임시 디렉터리는 지운다 — 남기면 uid 101 이 열지 못해 기동 실패 (/tmp 는 sticky)
RUN apk upgrade --no-cache \
 && sed -i '/^user /d' /etc/nginx/nginx.conf \
 && sed -i -E 's,(/var)?/run/nginx\.pid,/tmp/nginx.pid,' /etc/nginx/nginx.conf \
 && sed -i '/^http {/a \    client_body_temp_path /tmp/client_temp;\n    proxy_temp_path /tmp/proxy_temp;\n    fastcgi_temp_path /tmp/fastcgi_temp;\n    uwsgi_temp_path /tmp/uwsgi_temp;\n    scgi_temp_path /tmp/scgi_temp;' /etc/nginx/nginx.conf \
 && chown -R 101:0 /var/cache/nginx && chmod -R g+w /var/cache/nginx \
 && ! grep -q '^user ' /etc/nginx/nginx.conf \
 && grep -q 'pid .*/tmp/nginx.pid' /etc/nginx/nginx.conf \
 && grep -q 'client_body_temp_path /tmp/client_temp' /etc/nginx/nginx.conf \
 && nginx -t \
 && rm -rf /tmp/nginx.pid /tmp/*_temp
COPY --from=build /app/dist /usr/share/nginx/html
# 이미지의 nginx 사용자(uid 101). k8s base/web 의 runAsUser: 101 과 같다
USER 101
EXPOSE 8080
