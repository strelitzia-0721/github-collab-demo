#!/usr/bin/env bash
# 快速模式：生产构建 + 静态服务（首屏秒开，适合演示/给组员看）
set -uo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP="$REPO_ROOT/office-desk"

echo "==> 确保 MariaDB 运行"
sudo mkdir -p /run/mysqld
sudo chown -R mysql:mysql /run/mysqld
if ! mysqladmin ping --silent 2>/dev/null; then
  sudo service mariadb start >/dev/null 2>&1 || true
  for i in $(seq 1 60); do
    mysqladmin ping --silent 2>/dev/null && break
    sleep 1
  done
fi
mysqladmin ping --silent 2>/dev/null && echo "    MariaDB OK" || echo "    ⚠️ MariaDB 未运行"

echo "==> 构建前端（dist 不存在时）"
DIST="$APP/admin/apps/web-antd/dist"
NEED_BUILD=0

if [ ! -f "$DIST/index.html" ]; then
  NEED_BUILD=1
elif ! grep -q '/admin/' "$DIST/index.html" 2>/dev/null; then
  echo "    检测到旧构建（base 不是 /admin/），自动重建"
  NEED_BUILD=1
fi

if [ "$NEED_BUILD" = "1" ]; then
  (cd "$APP/admin" && pnpm build:antd) || echo "    ⚠️ 构建失败，请查看输出"
else
  echo "    已有正确构建产物，跳过构建"
fi

pkill -f "php -S 0.0.0.0:8080" 2>/dev/null || true
pkill -f "php -S 0.0.0.0:9000" 2>/dev/null || true
pkill -f "vite --mode development" 2>/dev/null || true
sleep 1

echo "==> 启动 Easy!Appointments :8080"
cd "$APP/backend" && setsid env PHP_CLI_SERVER_WORKERS=6 php -S 0.0.0.0:8080 -t . router.php > /tmp/ea-backend.log 2>&1 < /dev/null &

echo "==> 启动办公台门户 :9000"
cd "$APP/portal" && setsid env PHP_CLI_SERVER_WORKERS=6 php -S 0.0.0.0:9000 -t . router.php > /tmp/ea-portal.log 2>&1 < /dev/null &

echo "==> Vben 管理台由 8080 提供：/admin/"

# 智伴夕阳四端（本地演示服务，公网模式）
if [ -f "$APP/companion-dev/server.cjs" ]; then
  echo "==> 启动智伴夕阳四端 :18960"
  (cd "$APP/companion-dev" && setsid env COMPANION_PORT=18960 COMPANION_ALLOW_PUBLIC=1 \
      COMPANION_FAMILY_PASSWORD="${COMPANION_FAMILY_PASSWORD:-family123}" \
      COMPANION_ELDER_PASSWORD="${COMPANION_ELDER_PASSWORD:-elder123}" \
      COMPANION_STUDENT_PASSWORD="${COMPANION_STUDENT_PASSWORD:-student123}" \
      node server.cjs > /tmp/companion.log 2>&1 < /dev/null &)
fi

sleep 4
echo "---- 状态 ----"
for p in 8080 9000 18960; do
  code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 8 "http://127.0.0.1:${p}/" || echo 000)
  echo "${p} => ${code}"
done
echo "---------------"
echo "日志：/tmp/ea-backend.log /tmp/ea-portal.log /tmp/vben-static.log"
