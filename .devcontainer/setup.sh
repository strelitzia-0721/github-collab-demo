#!/usr/bin/env bash
# 首次创建容器时执行：初始化数据库、配置、依赖
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP="$REPO_ROOT/office-desk"
DB_NAME="easyappointments"
DB_USER="ea"
DB_PASS="ea_dev_2026"

echo "==> 启动 MariaDB"
sudo service mariadb start || true
for i in $(seq 1 30); do
  if mysqladmin ping --silent 2>/dev/null; then break; fi
  sleep 1
done

echo "==> 创建数据库与账号"
sudo mysql -e "CREATE DATABASE IF NOT EXISTS ${DB_NAME} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
sudo mysql -e "CREATE USER IF NOT EXISTS '${DB_USER}'@'%' IDENTIFIED BY '${DB_PASS}';"
sudo mysql -e "GRANT ALL PRIVILEGES ON ${DB_NAME}.* TO '${DB_USER}'@'%'; FLUSH PRIVILEGES;"

echo "==> 生成 backend/config.php"
if [ ! -f "$APP/backend/config.php" ]; then
  sed -e "s/const DB_HOST = .*/const DB_HOST = '127.0.0.1';/" \
      -e "s/const DB_NAME = .*/const DB_NAME = '${DB_NAME}';/" \
      -e "s/const DB_USERNAME = .*/const DB_USERNAME = '${DB_USER}';/" \
      -e "s/const DB_PASSWORD = .*/const DB_PASSWORD = '${DB_PASS}';/" \
      -e "s#const BASE_URL = .*#const BASE_URL = 'http://localhost:8080';#" \
      "$APP/backend/config.example.php" > "$APP/backend/config.php"
fi

echo "==> 初始化 Easy!Appointments"
if ! mysql -u"${DB_USER}" -p"${DB_PASS}" -h 127.0.0.1 -e "USE ${DB_NAME}; SELECT 1 FROM ea_users LIMIT 1;" >/dev/null 2>&1; then
  (cd "$APP/backend" && php index.php console install) || echo "初始化失败，请手动执行 php index.php console install"
fi

echo "==> 写入 EA API Token"
TOKEN_FILE="$APP/admin/apps/web-antd/.env.development.local"
if [ ! -f "$TOKEN_FILE" ]; then
  TOKEN="$(php -r 'echo bin2hex(random_bytes(20));')"
  mysql -u"${DB_USER}" -p"${DB_PASS}" -h 127.0.0.1 "${DB_NAME}" \
    -e "UPDATE ea_settings SET value='${TOKEN}' WHERE name='api_token';"
  printf 'EA_API_TOKEN=%s\n' "${TOKEN}" > "$TOKEN_FILE"
fi

echo "==> 安装管理台依赖（首次较慢，约 3-5 分钟）"
(cd "$APP/admin" && CI=true pnpm install --frozen-lockfile || CI=true pnpm install)

echo "==> 完成，执行 start.sh 启动服务"