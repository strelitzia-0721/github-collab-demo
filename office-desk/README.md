# 办公台（Office Desk）

三端一体的办公预约系统：Easy!Appointments 后端 + Vben Admin 管理台 + uni-app x 移动端。

## 目录结构

```
office-desk/
├── backend/   Easy!Appointments 1.6.1（PHP 8.3 + MySQL 8，端口 8080）
├── admin/     Vue Vben Admin 5.7.0（Vue3 + Vite，端口 5666）
├── mobile/    uni-app x 工程（需 HBuilderX 打开 mobile/src）
└── start-all.cmd  一键启动后端 + 管理台
```

## 端口与账号

| 服务 | 地址 | 账号 |
|---|---|---|
| 预约前台（EA） | http://localhost:8080 | 无需登录 |
| 管理后台（EA） | http://localhost:8080/login | administrator / administrator |
| 管理台（Vben） | http://localhost:5666 | super / vben（演示账号） |
| MySQL（开发实例） | 127.0.0.1:3307 | ea / ea_dev_2026 |

## 启动

```bat
start-all.cmd
```

或分开启动：

```bat
:: 后端
"%LOCALAPPDATA%\ea-dev" 下的 my.ini 启动 mysqld（3307）
php -S 127.0.0.1:8080 -t backend backend\router.php

:: 管理台
cd admin && pnpm dev:antd
```

## 说明

- MySQL 3307 是独立开发实例（`%LOCALAPPDATA%\ea-dev\mysql-data`），不影响系统里原有的 3306。
- Vben 用 Node 26 跑会有 engine 警告（官方要求 22.18+/24.12+），目前功能正常；如需严格一致可装 Node 24。
- uni-app x 工程需用 HBuilderX 打开 `mobile/src`（Hello uni-app x 示例），本项目尚未改造为业务页面。