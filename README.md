# github-collab-demo

GitHub 多人协作演示仓库，配套规范见 [docs/workflow.md](docs/workflow.md)。

## 约定
- main 分支受保护，所有改动走 Pull Request
- PR 描述按模板填写，关联 Issue（`Closes #12`）
- 一个 PR 只做一件事，尽量 400 行以内
## 智伴夕阳整合入口

[四端启动说明与验收记录](office-desk/integration/验收与启动.md)。启动后，在运行服务的电脑上打开 http://127.0.0.1:18960/ 进入角色入口。学生可直接查看附近预约，也可保存空闲时间后查看匹配预约。

### 在 Codespaces 打开最新版

[用 main 创建 Codespace](https://codespaces.new/strelitzia-0721/github-collab-demo?ref=main)。等待容器初始化完成，在 **Ports（端口）** 中打开 **18960 · 智伴夕阳**。已有 Codespace 可在更新到 main 后重启容器，或运行 `bash .devcontainer/start-companion.sh`。若提示旧服务占用端口，请重启容器。

测试账号为 family、elder、studentA、studentB 和 admin。在当前 Codespace 终端运行 `cat ~/.local/share/zhiban-companion/test-password` 查看该实例的初始测试密码。每个 Codespace 使用独立的测试数据库；要一起查看同一笔预约，需要访问同一实例并拥有端口访问权限。
