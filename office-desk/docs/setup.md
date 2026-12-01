# 从零部署办公台

> 适用于 Windows 11。其他系统把路径和安装方式换掉即可，步骤一致。

## 一、环境依赖

| 组件 | 版本 | 用途 | 安装 |
|---|---|---|---|
| PHP | 8.2+（推荐 8.3） | 运行 Easy!Appointments | `winget install PHP.PHP.8.3` |
| MySQL | 8.0+ | 数据库 | 已有 MySQL 可复用，建议单独开一个实例/端口 |
| Node.js | 22.18+ 或 24.12+ | Vben 管理台 | `winget install OpenJS.NodeJS.LTS` |
| pnpm | 11+ | 包管理 | `npm i -g pnpm@11.16.0` |
| HBuilderX | 5.x | 编译 uni-app x（可选） | https://www.dcloud.io/hbuilderx.html |
| Git | 任意 | 拉代码 | `winget install Git.Git` |

### PHP 扩展（必须）

编辑 PHP 目录下的 `php.ini`（从 `php.ini-development` 复制），取消注释：

```
extension=curl
extension=fileinfo
extension=gd
extension=intl
extension=mbstring
extension=mysqli
extension=openssl
extension=pdo_mysql
extension=sockets
extension=zip
```

并设置 `extension_dir = "<PHP目录>\ext"`、`date.timezone = Asia/Shanghai`。

验证：`php -m | findstr /i "curl gd mbstring mysqli pdo_mysql intl"`

## 二、获取代码

```bash
git clone https://github.com/strelitzia-0721/github-collab-demo.git
cd github-collab-demo/office-desk
```

## 三、准备数据库

启动 MySQL（示例为 3307 独立实例，避免和系统 3306 冲突），然后建库建用户：

```sql
CREATE DATABASE easyappointments CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'ea'@'%' IDENTIFIED BY '你的密码';
GRANT ALL PRIVILEGES ON easyappointments.* TO 'ea'@'%';
FLUSH PRIVILEGES;
```

## 四、配置后端

```bash
copy backend\config.example.php backend\config.php
```

编辑 `backend\config.php`：

```php
const BASE_URL = 'http://localhost:8080';
const LANGUAGE = 'chinese';
const DEBUG_MODE = true;
const DB_HOST = '127.0.0.1';
const DB_NAME = 'easyappointments';
const DB_USERNAME = 'ea';
const DB_PASSWORD = '你的密码';
```

如果 MySQL 不是 3306，在 `backend/application/config/database.php` 里补一行：

```php
$db['default']['port'] = 3307;
```

### 初始化（建表 + 管理员）

```bash
cd backend
php index.php console install
```

会输出管理员用户名/密码（默认 `administrator` / `administrator`，登录后请立刻修改）。

## 五、启动服务

```bash
# 后端（注意 WorkingDirectory 必须在 backend，否则找不到 system 目录）
php -S 0.0.0.0:8080 -t backend backend/router.php

# 门户
php -S 0.0.0.0:9000 -t portal portal/router.php

# 管理台
cd admin && pnpm install && pnpm dev:antd
```

管理台首次启动需要生成 EA API Token：

1. 登录 EA 后台 → 设置 → API → 填入一个随机字符串并保存；
2. 新建 `admin/apps/web-antd/.env.development.local`：

```
EA_API_TOKEN=刚才保存的 token
```

3. 重新启动 `pnpm dev:antd`。

## 六、uni-app（可选）

1. 用 HBuilderX 打开 `mobile/src`（导入项目）；
2. 命令行编译为 H5：
   ```bash
   cli.exe launch web --project <绝对路径>\mobile\src
   ```
3. 打开 http://localhost:5173/web/#/pages/booking/index

> 注意：HBuilderX 的 cli 必须先 `cli.exe open` 启动主程序，否则报“与主程序的连接已中断”。

## 七、常见问题

| 现象 | 原因 / 解决 |
|---|---|
| 页面白屏、CSS 不加载，URL 里出现 `http://host\/assets` | Windows 下 `SCRIPT_NAME` 带反斜杠，`application/config/config.php` 里 base_url 已做 `str_replace('\\','/')`，确认用的是仓库版本 |
| `Your system folder path does not appear to be set correctly` | `php -S` 的**工作目录**不在 `backend`，用 `cd backend` 或 `-WorkingDirectory` |
| Vben 报 `Preprocessor dependency "sass" not found` | 在 `mobile/src`（uni-app）或对应项目根执行 `npm i sass --no-save` |
| Vben 提示 `Unsupported engine` | 官方要求 Node 22.18+/24.12+，功能不受影响；严格可装 Node 24 |
| 登录后一直 401 | 检查 `.env.development.local` 的 `EA_API_TOKEN` 是否与 EA 设置里一致 |
| 远程访问打不开 | 检查服务是否绑 `0.0.0.0`、Windows 防火墙是否放行端口、Tailscale 是否在线 |
| MySQL 报 `Access denied` | 账号仅允许 `localhost`，连接时用 `-h 127.0.0.1`，并在 my.ini 里加 `bind-address=127.0.0.1` |

## 八、安全注意

- **不要**把 `config.php`、`.env.development.local`、数据库密码提交到仓库；
- 管理员默认密码上线前必须修改；
- 对外只开放 8080 前台预约；后台（`/login`）和 5666 管理台建议仅 tailnet 内访问；
- MySQL 只监听 `127.0.0.1`。