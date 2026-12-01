#!/usr/bin/env bash
# 每次启动容器时执行：拉起 MySQL、EA、门户、管理台
set -uo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP="$REPO_ROOT/office-desk"

echo "==> 确保 MariaDB 运行"
sudo service mariadb start >/dev/null 2>&1 || true
for i in $(seq 1 30); do
  mysqladmin ping --silent 2>/dev/null && break
  sleep 1
done

pkill -f "php -S 0.0.0.0:8080" 2>/dev/null || true
pkill -f "php -S 0.0.0.0:9000" 2>/dev/null || true
pkill -f "vite --mode development" 2>/dev/null || true
sleep 1

echo "==> 启动 Easy!Appointments :8080"
cd "$APP/backend"
nohup php -S 0.0.0.0:8080 -t . router.php > /tmp/ea-backend.log 2>&1 &

echo "==> 启动办公台门户 :9000"
cd "$APP/portal"
nohup php -S 0.0.0.0:9000 -t . router.php > /tmp/ea-portal.log 2>&1 &

echo "==> 启动 Vben 管理台 :5666（后台安装依赖完成后生效）"
cd "$APP/admin"
nohup pnpm dev:antd > /tmp/vben.log 2>&1 &

sleep 5
echo "---- 状态 ----"
curl -s -o /dev/null -w "8080 => %{http_code}\n" http://127.0.0.1:8080/ || true
curl -s -o /dev/null -w "9000 => %{http_code}\n" http://127.0.0.1:9000/ || true
curl -s -o /dev/null -w "5666 => %{http_code}\n" http://127.0.0.1:5666/ || true
echo "---------------"
echo "日志：/tmp/ea-backend.log  /tmp/ea-portal.log  /tmp/vben.log"