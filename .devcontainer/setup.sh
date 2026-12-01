#!/usr/bin/env bash
# 首次创建容器时执行：初始化数据库、配置、依赖
set -uo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP="$REPO_ROOT/office-desk"
DB_NAME="easyappointments"
DB_USER="ea"
DB_PASS="ea_dev_2026"

echo "==> [1/5] 准备 backend/config.php"
if [ ! -f "$APP/backend/config.php" ]; then
  sed -e "s/const DB_HOST = .*/const DB_HOST = '127.0.0.1';/" \
      -e "s/const DB_NAME = .*/const DB_NAME = '${DB_NAME}';/" \
      -e "s/const DB_USERNAME = .*/const DB_USERNAME = '${DB_USER}';/" \
      -e "s/const DB_PASSWORD = .*/const DB_PASSWORD = '${DB_PASS}';/" \
      -e "s#const BASE_URL = .*#const BASE_URL = 'http://localhost:8080';#" \
      "$APP/backend/config.example.php" > "$APP/backend/config.php"
  echo "    已生成"
else
  echo "    已存在，跳过"
fi

echo "==> [2/5] 启动 MariaDB"
sudo mkdir -p /run/mysqld
sudo chown -R mysql:mysql /run/mysqld
sudo service mariadb start >/dev/null 2>&1 || true

for i in $(seq 1 60); do
  mysqladmin ping --silent 2>/dev/null && break
  sleep 1
done

if ! mysqladmin ping --silent 2>/dev/null; then
  echo "    MariaDB 未启动，尝试重新初始化数据目录"
  sudo mariadb-install-db --user=mysql --datadir=/var/lib/mysql >/dev/null 2>&1 || true
  sudo service mariadb start >/dev/null 2>&1 || true
  sleep 8
fi

if mysqladmin ping --silent 2>/dev/null; then
  echo "    MariaDB 就绪"
else
  echo "    ⚠️ MariaDB 仍未启动，请查看 /var/log/mysql/error.log"
fi

echo "==> [3/5] 创建数据库与账号"
sudo mysql -e "CREATE DATABASE IF NOT EXISTS ${DB_NAME} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" 2>/dev/null || echo "    ⚠️ 建库失败"
sudo mysql -e "CREATE USER IF NOT EXISTS '${DB_USER}'@'%' IDENTIFIED BY '${DB_PASS}';" 2>/dev/null || true
sudo mysql -e "CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASS}';" 2>/dev/null || true
sudo mysql -e "GRANT ALL PRIVILEGES ON ${DB_NAME}.* TO '${DB_USER}'@'%';" 2>/dev/null || true
sudo mysql -e "GRANT ALL PRIVILEGES ON ${DB_NAME}.* TO '${DB_USER}'@'localhost';" 2>/dev/null || true
sudo mysql -e "FLUSH PRIVILEGES;" 2>/dev/null || true

echo "==> [4/5] 初始化 Easy!Appointments"
if mysql -u"${DB_USER}" -p"${DB_PASS}" -h 127.0.0.1 -e "USE ${DB_NAME}; SELECT 1 FROM ea_users LIMIT 1;" >/dev/null 2>&1; then
  echo "    已有数据，跳过"
else
  (cd "$APP/backend" && php index.php console install) || echo "    ⚠️ 初始化失败，稍后可手动执行 php index.php console install"
fi

echo "==> [5/5] 生成 EA API Token 并安装管理台依赖"
TOKEN_FILE="$APP/admin/apps/web-antd/.env.development.local"
if [ ! -f "$TOKEN_FILE" ]; then
  TOKEN="$(php -r 'echo bin2hex(random_bytes(20));')"
  mysql -u"${DB_USER}" -p"${DB_PASS}" -h 127.0.0.1 "${DB_NAME}" \
    -e "INSERT INTO ea_settings (name, value) VALUES ('api_token', '${TOKEN}') ON DUPLICATE KEY UPDATE value='${TOKEN}';" 2>/dev/null \
    || mysql -u"${DB_USER}" -p"${DB_PASS}" -h 127.0.0.1 "${DB_NAME}" \
       -e "UPDATE ea_settings SET value='${TOKEN}' WHERE name='api_token';" 2>/dev/null
  printf 'EA_API_TOKEN=%s\n' "${TOKEN}" > "$TOKEN_FILE"
  echo "    已写入 .env.development.local"
fi

(cd "$APP/admin" && CI=true pnpm install --frozen-lockfile) || (cd "$APP/admin" && CI=true pnpm install) || echo "    ⚠️ pnpm install 失败，请手动执行"

echo "==> 完成。运行 bash .devcontainer/start.sh 启动服务"