# 办公台（Office Desk）

三端一体的办公预约系统：**Easy!Appointments** 后端 + **Vben Admin** 管理台 + **uni-app x** 移动端，外加一个统一入口门户。

## 目录结构

```
office-desk/
├── backend/   Easy!Appointments 1.6.1（PHP 8.3 + MySQL），端口 8080
├── admin/     Vue Vben Admin 5.7.0（Vue3 + Vite），端口 5666
├── mobile/    uni-app x 工程（HBuilderX 打开 mobile/src），H5 端口 5173
├── portal/    办公台统一入口（端口 9000）+ 手机版预约页 + EA 反向代理
├── docs/      安装与排错文档
└── start-all.cmd  一键启动全部服务
```

## 端口与入口

| 入口 | 地址 | 说明 |
|---|---|---|
| 办公台首页 | http://localhost:9000 | 五个卡片，带服务状态探测 |
| 员工预约（EA 前台） | http://localhost:8080 | 无需登录 |
| 预约后台（EA Admin） | http://localhost:8080/login | EA 账号登录 |
| 管理台（Vben） | http://localhost:8080/admin/ | **EA 账号登录**，与前台同端口 |
| 手机预约页 | http://localhost:9000/booking.html | 为手机优化，直接写 EA |
| uni-app（H5） | http://localhost:5173/web/#/pages/booking/index | 需 HBuilderX 编译 |
| MySQL（开发库） | 127.0.0.1:3307 | 独立实例，不影响系统 3306 |

## 账号

统一使用 Easy!Appointments 的 `ea_users` 账号体系：

- 用户名：`administrator`
- 密码：**由项目管理员单独告知**（仓库内不保存任何密码，首次部署后请立即修改）

Vben 管理台与 EA 后台共用同一套账号（Vben 通过 `/api/v1/auth/login` 验证）。

## 启动

```bat
start-all.cmd
```

首次部署请先看 [docs/setup.md](docs/setup.md)（环境依赖、建库、配置文件、常见坑）。

## 远程访问

推荐用 **Tailscale** 组网：本机加入 tailnet 后，组员安装 Tailscale 并接受邀请，即可通过 `http://<本机Tailscale IP>:8080` 访问，公网扫不到，不需要任何端口映射。

需要的端口：8080、9000、5666、5173（仅 tailnet 或局域网使用，不要直接暴露到公网）。

## 技术要点

- EA 由 `php -S 0.0.0.0:8080 -t backend backend/router.php` 运行（内置服务器 + router）。
- 代理层注入 EA 的 `api_token`，浏览器不接触 token；Vben 登录使用单独的 HMAC token。
- 后端新增 `POST /api/v1/auth/login`、`GET /api/v1/auth/me` 两个接口（`application/controllers/api/v1/Auth_api_v1.php`）。
- 配置样例见 `backend/config.example.php`，真实 `config.php` 与 `.env.development.local` 已被 `.gitignore` 排除。
## 云端开发（GitHub Codespaces）

不想在本机装环境，可以直接在浏览器里跑：

1. 仓库页 → **Code → Codespaces → Create codespace on main**（或点 `<> Code` 旁边的加号）；
2. 首次创建约 5–8 分钟（自动装 PHP 8.3 + MariaDB + Node 22 + pnpm，并初始化数据库）；
3. 完成后容器自动启动三个服务，端口会自动转发：
   - `8080` → Easy!Appointments（前台/后台）
   - `9000` → 办公台门户 + 手机预约页
   - `5666` → Vben 管理台

手动重启服务：

```bash
bash .devcontainer/start.sh     # 拉起 MySQL + 三个服务
tail -f /tmp/ea-backend.log     # 看后端日志
```

> 注意：Codespaces 使用免费额度（约 120 核·小时/月），不用时记得 Stop codespace；容器内的数据库是独立的，与本地数据不互通。
## 两种运行模式（重要）

| 模式 | 命令 | 启动速度 | 适用 |
|---|---|---|---|
| **静态模式（推荐）** | `start-fast.cmd`（Windows）/ `bash .devcontainer/start-fast.sh`（Codespaces） | 首次构建 2–3 分钟，之后**秒开** | 演示、日常使用、给组员看 |
| 开发模式 | `start-all.cmd` / `bash .devcontainer/start.sh` | 启动快，但首屏要现场编译，慢 | 正在改前端代码时 |

静态模式的原理：`pnpm build:antd` 生成 `apps/web-antd/dist`，再由 `admin/serve.php`（PHP 内置服务器）直接发静态文件，并代理 `/ea-api` 到 8080。改过前端代码后需删掉 `dist` 重新构建。

> 仓库为了瘦身已移除 `uni_modules/**/app-ios/**`（约 280MB iOS 框架）。如果要在 iOS 真机上编译 uni-app，需要重新从官方模板补齐这些目录。
