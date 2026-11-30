# 多人协作流程

1. 从 main 拉新分支：`git switch -c feat/你的功能`
2. 小步提交：一个分支只做一件事
3. `git push -u origin feat/你的功能`
4. 网页/gh 开 PR，指定 reviewer
5. 评审通过后 Squash and merge，删除分支
6. 回到 main 拉最新：`git switch main && git pull`

## 分支命名
- `feat/xxx` 新功能
- `fix/xxx` 修 bug
- `docs/xxx` 文档
- `chore/xxx` 杂务

## 提交信息
`feat: 增加登录校验` / `fix: 修复空指针`