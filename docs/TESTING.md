# FlowTree 验收记录

测试日期：2026-07-13（Asia/Shanghai）

## 自动化检查

命令：

```bash
node --check app.js
node --check state-storage.js
node --test tests/*.test.mjs
```

结果：8 个测试全部通过，0 失败。覆盖访客缓存、用户缓存、pending save、Supabase upsert、两个 user id 的行隔离、无效导入、认证信息不导出、唯一入口、Pages Actions、publishable key 和 RLS SQL 静态检查。

## 本地浏览器回归

已通过：

- 根地址默认进入 `#/doing`。
- `workspace-demo.html#/workspace-demo/item/...` 跳转到 `index.html#/doing/item/...`。
- session 检查完成前使用 auth loading 界面，不初始化用户示例数据。
- 无 session 时显示登录/注册/重置密码和“先以访客模式使用”。
- 访客模式显示“数据只保存在当前浏览器”的持续提示。
- 访客新增任务成功；刷新并重新进入访客模式后任务仍存在。
- 测试任务已通过正常 UI 删除，没有留在验收浏览器数据中。
- `#/doing`、今日任务、具体任务看板可渲染。
- 导出操作已触发并显示成功提示；导出结构的自动化测试确认不含 token。
- 应用控制台未出现持续的应用错误或警告。

## 仍需连接外部环境验证

- 在 Supabase 执行 `supabase/migrations/001_user_states.sql`。
- 使用两个真实测试账号验证注册、session 刷新恢复、退出清屏、同账号跨浏览器恢复和账号间 RLS 隔离。
- push `main` 后检查 GitHub Actions deploy job、正式 URL 资源状态和线上 `version.json`。

2026-07-13 外部状态：GitHub Pages API 显示现有站点为 `legacy` 构建且 commit `e12a0670...` 状态 `built`。当前 GitHub CLI token 缺少 `workflow` scope，设备授权端点超时，因此新版 workflow 尚未推送，远端 `main` 未移动。

这些外部验收未全部通过前，不创建 `submission-v1` 标签。
