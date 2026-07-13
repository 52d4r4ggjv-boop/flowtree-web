# FlowTree 验收记录

测试日期：2026-07-13（Asia/Shanghai）

## 自动化检查

命令：

```bash
node --check app.js
node --check state-storage.js
node --test tests/*.test.mjs
```

结果：9 个测试全部通过，0 失败。覆盖访客独立命名空间、旧访客数据不自动导入、访客缓存、用户缓存、pending save、Supabase upsert、两个 user id 的行隔离、无效导入、认证信息不导出、唯一入口、Pages Actions、publishable key 和 RLS SQL 静态检查。

## 本地浏览器回归

已通过：

- 根地址默认进入 `#/doing`。
- `workspace-demo.html#/workspace-demo/item/...` 跳转到 `index.html#/doing/item/...`。
- session 检查完成前使用 auth loading 界面，不初始化用户示例数据。
- 无 session 时显示登录/注册/重置密码和“先以访客模式使用”。
- 访客模式显示“数据只保存在当前浏览器”的持续提示。
- 新访客进入工作台时为 0 项，不显示原型示例任务。
- 访客可从空工作台创建第一项任务和新看板；刷新并重新进入访客模式后任务仍存在。
- 空的“今日任务”页面可同时创建新看板和第一项今日任务。
- 访客工作台只显示访客自己插旗的任务，不再混入固定原型卡片。
- “清空访客数据”会回到空状态，并明确不删除旧访客备份或登录账号数据。
- 测试任务已通过正常 UI 删除，没有留在验收浏览器数据中。
- `#/doing`、今日任务、具体任务看板可渲染。
- 导出操作已触发并显示成功提示；导出结构的自动化测试确认不含 token。
- 应用控制台未出现持续的应用错误或警告。

## GitHub Pages 部署验收

已通过：

- PR #1 已合并，远端 `main` 为 `195bca90272277f5cf13b8488cd880ca45aaa3ce`。
- workflow run `29227566930` 的 build/deploy jobs 成功。
- deployment `5419909935` 状态为 `success`，Pages API 为 `built`、`build_type: workflow`。
- 实际部署 artifact 包含全部主要资源，`version.json` 与 JS/CSS cache busting 使用部署 SHA。
- 对实际部署 artifact 的浏览器回归通过根路由、版本显示、访客新增、刷新恢复、删除、旧 URL 跳转和控制台检查。

当前执行环境直连 `github.io` 时 TLS/浏览器导航超时，因此还需从普通网络浏览器补一次正式 URL 交互确认。

## Supabase 外部验收

已完成：

- 执行 `supabase/migrations/001_user_states.sql`。
- 未登录 REST 请求返回 401 permission denied，表存在且 anon 不可读取。
- Email provider 已启用，signup 未禁用。

仍需：

- 使用两个已确认的专用账号验证注册完成、session 刷新恢复、退出清屏、首条 upsert、更新、同账号跨浏览器恢复和账号间 RLS 隔离。
- 当前 `mailer_autoconfirm: false`；保留测试域被 Supabase 拒绝且没有创建账号。为避免向不相关邮箱发送确认邮件，没有使用随机真实邮箱继续测试。

这些外部验收未全部通过前，不创建 `submission-v1` 标签。
