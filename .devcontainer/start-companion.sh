#!/usr/bin/env bash
set -euo pipefail
app="$(cd "$(dirname "$0")/../office-desk" && pwd)"
runtime="$HOME/.local/share/zhiban-companion"
mkdir -p "$runtime"
chmod 700 "$runtime"
export EA_DB_PORT=3306
export COMPANION_BACKEND="$runtime/backend"
mkdir -p "$COMPANION_BACKEND"
cp -a "$app/backend/." "$COMPANION_BACKEND/"
sed -i -E "s/(const DB_NAME = )'easyappointments'/\1'companion_integration'/" "$COMPANION_BACKEND/config.php"
php -r 'require getenv("COMPANION_BACKEND")."/config.php"; exit(Config::DB_NAME==="companion_integration"?0:1);'

sudo mysql -e "CREATE DATABASE IF NOT EXISTS companion_integration CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; GRANT ALL ON companion_integration.* TO 'ea'@'localhost';"
cd "$COMPANION_BACKEND"
php index.php console migrate
sudo mysql companion_integration < "$app/integration/schema.sql"
sudo mysql companion_integration < "$app/integration/identity.sql"
sudo mysql companion_integration -e "INSERT INTO ea_settings(name,value) SELECT 'api_token',HEX(RANDOM_BYTES(32)) WHERE NOT EXISTS(SELECT 1 FROM ea_settings WHERE name='api_token');"
umask 077
if [[ ! -s "$runtime/test-password" ]]; then
  php -r 'echo bin2hex(random_bytes(16)),PHP_EOL;' > "$runtime/test-password"
fi
export COMPANION_TEST_PASSWORD="$(cat "$runtime/test-password")"
if [[ "$(sudo mysql -Ns companion_integration -e 'SELECT COUNT(*) FROM ea_companion_members WHERE kind="admin"')" == 0 ]]; then
  php "$app/integration/seed.php"
fi
(cd "$app/integration/admin" && CI=true pnpm install --frozen-lockfile && pnpm run build)
export COMPANION_PUBLIC_ORIGIN=""
if [[ -n "${CODESPACE_NAME:-}" ]]; then
  export COMPANION_PUBLIC_ORIGIN="https://${CODESPACE_NAME}-18960.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-app.github.dev}"
fi
if ! curl -fsS http://127.0.0.1:18960/evening.css >/dev/null 2>&1; then
  if curl -s -o /dev/null http://127.0.0.1:18960/; then
    echo "18960 已被其他服务占用，请重启 Codespace 后再运行。" >&2
    exit 1
  fi
  setsid env PHP_CLI_SERVER_WORKERS=4 php -S 127.0.0.1:18960 "$app/integration/router.php" > "$runtime/server.log" 2>&1 < /dev/null &
fi
curl --retry 8 --retry-connrefused -fsS http://127.0.0.1:18960/identity | grep -q '学生证照片'
echo "整合版已启动。打开 Ports → 18960。测试账号密码保存在 $runtime/test-password"
