# “智伴夕阳”陪伴预约后台 · 第一天交付

## 1. 范围与入口

- 管理台入口：登录后进入 **智伴夕阳 → 陪伴预约**，页面地址 `/office/appointments`。
- 权限：沿用 Easy!Appointments 管理员账号体系和 API Token；匿名访问业务接口返回 401。
- 本日只实现 GET 查询，不提供创建、确认、拒绝、接单或修改状态的写操作。
- 演示管理员：`demo_admin`；演示数据中的老人和家属姓名均脱敏，学生使用虚拟展示别名“学生甲/学生乙”。
- 当前仓库实际后台框架为 **Vben Admin 5.8**，未发现 Soybean Admin 工程或依赖。本次按仓库既有 Vben/Ant Design Vue 风格实现。

## 2. 后端契约

### 列表

```http
GET /api/v1/companionship/appointments?orderNo={hash}&status={statusKey}
```

- 列表、详情均读取 `easyappointments.appointments` 及其关联服务、用户数据。
- `orderNo` 与家属端共用 `appointments.hash`。
- 支持的状态：`pending`、`confirmed`、`accepted`、`rejected`、`cancelled`、`rescheduled`、`completed`。
- 原始 `appointments.status` 会一并返回，便于发现三端字段不一致。

### 详情

```http
GET /api/v1/companionship/appointments/{orderNo}
```

返回发起人、老人确认、学生接单、操作时间及脱敏展示名。若预约备注中包含结构化 `companionship` 元数据，则读取 `confirmedAt`、`acceptedAt` 等实际业务时间；旧预约没有相应字段时明确显示“后端未记录”，不用记录更新时间冒充业务操作时间。

### 当前字段缺口

1. Easy!Appointments 只有 `book_datetime`、`create_datetime`、`update_datetime`，没有独立的老人确认时间、学生接单时间字段。
2. 当前学生接单最终状态落在单个 `id_users_provider` 上，没有接单流水表或并发唯一约束。
3. 尚未发现学生端“可接订单/不可见订单”查询接口，因此场景 B、D 的完整三端验证被阻塞。

## 3. 联调与验收结果

本次验证在本机真实 PHP 8.3 + MySQL 8.0 + Easy!Appointments 后端上执行。四场景的业务数据为**预先写入真实测试数据库的合成数据**，管理台没有前端 mock；家属下单到后台查单的录像使用真实 POST/GET 请求。

| 场景 | 订单号 | 预期结果 | 实际结果 | 是否通过 | 问题负责人 |
|---|---|---|---|---|---|
| 午前最短联调 | `qabfzvZSGYK4` | 家属端创建预约，管理台按同一订单号找到 | 家属端创建成功；管理台查询到“待接单”，老人显示“李**” | 通过 | 无 |
| A | `ZBXY-DAY1-A-20261202` | 家属代约，老人同意，学生甲接单，后台显示学生甲和“已接单” | 后台显示“已接单”、学生甲、老人已确认；学生端与家属端的同步展示尚未验证 | 部分通过（管理台） | 学生端、家属端 |
| B | `ZBXY-DAY1-B-20261202` | 老人拒绝，后台显示“已拒绝”，学生端看不到该单 | 后台显示“已拒绝”且无接单学生；学生端可见性接口尚不存在 | 部分通过（管理台） | 后端、学生端 |
| C | `ZBXY-DAY1-C-20261202` | 无学生覆盖完整服务时段，后台仍能找到待接订单，家属端能看到当前状态 | 后台能找到“待接单”订单；家属端没有订单状态查询页 | 部分通过（管理台） | 后端、家属端 |
| D | `ZBXY-DAY1-D-20261202` | 两名符合条件学生同时接单，仅一人成功，三端一致 | 当前只有最终 `providerId`，没有原子接单接口、接单流水或并发约束，无法验证唯一成功 | 阻塞 | 后端、学生端 |

机器可读结果见 [scenario-results.json](demo/scenario-results.json)。

## 4. 接口/状态统一建议

- 订单号统一使用 `appointments.hash`，家属端下单成功后必须展示并保存该值。
- 建议后端固定状态枚举：`pending`、`confirmed`、`accepted`、`rejected`、`cancelled`、`rescheduled`、`completed`。
- 场景 B 的学生可见性应由学生端查询接口过滤，不在后台页面兜底。
- 场景 D 需要后端增加原子“接单”事务，例如条件更新 `WHERE status = 'pending' AND winner IS NULL`，并返回 409 给失败学生。
- 建议后续迁移补齐 `elder_confirmed_at`、`student_accepted_at`、`student_id` 等显式字段；当前演示元数据只是过渡契约。

## 5. 修改文件

- `admin/apps/web-antd/src/router/routes/modules/office.ts`
- `admin/apps/web-antd/src/views/office/appointments/index.vue`
- `admin/apps/web-antd/src/api/office/companionship.ts`
- `admin/apps/web-antd/src/api/core/auth.ts`
- `admin/apps/web-antd/src/api/core/user.ts`
- `backend/application/config/routes.php`
- `backend/application/controllers/api/v1/Companionship_api_v1.php`
- `portal/booking.html`
- `portal/router.php`
- `scripts/seed-companionship-demo.sql`
- `scripts/verify-companionship-scenarios.mjs`
- `admin/scripts/record-companionship-demo.mjs`

本地 `backend/config.php`、`admin/apps/web-antd/.env.development.local` 被 `.gitignore` 排除，不提交敏感配置。

## 6. 复现与验证

1. 初始化 Easy!Appointments 测试库后执行 `scripts/seed-companionship-demo.sql`。
2. 启动 PHP 后端 `:8080`、门户 `:9000`、Vben 开发服务 `:5666`。
3. 运行 `node scripts/verify-companionship-scenarios.mjs` 生成场景结果。
4. 运行 `node admin/scripts/record-companionship-demo.mjs` 生成联调录像。
5. 对照运行 `pnpm -F @vben/web-antd run typecheck`。

## 7. 演示产物

- 录像：[companionship-day1-demo.webm](demo/recordings/companionship-day1-demo.webm)
- 家属端下单成功截图：[01-family-created-order.png](demo/screenshots/01-family-created-order.png)
- 后台按订单号查单截图：[02-admin-found-order.png](demo/screenshots/02-admin-found-order.png)
- 后台订单详情截图：[03-admin-order-detail.png](demo/screenshots/03-admin-order-detail.png)
- 演示订单号：`qabfzvZSGYK4`
