# FlowTree submission-v1 交付报告（Release Candidate）

状态：本地实现与本地验收完成；Supabase 后台 SQL、双账号测试和新版线上部署尚未完成，因此未创建 `submission-v1` 标签。

## 版本

- 版本名：`flowtree-v1`
- 应用代码提交：`fa23c0e`（`dev`）
- 正式 URL：<https://52d4r4ggjv-boop.github.io/flowtree-web/>
- 当前线上基线：GitHub Pages `legacy` 构建，commit `e12a0670aa1337ada94c1c61aaa7237caabc6236`，2026-07-06 构建成功；它还不是本报告中的 release candidate。

## 实际修改文件

| 文件 | 修改内容 |
| --- | --- |
| `.github/workflows/pages.yml` | main push/手动触发、官方 Pages artifact/deploy actions、权限、concurrency、必需文件检查、version.json、SHA cache busting |
| `.gitignore` | 忽略本地 zip、`_site` 和系统文件 |
| `index.html` | 唯一正式入口、访客提示、auth loading、同步重试、版本展示、统一存储脚本 |
| `workspace-demo.html` | 改为映射旧 hash 的轻量兼容跳转，不再加载第二套业务代码 |
| `app.js` | session 恢复、访客模式、统一 schema、工作台迁移、离线/云端同步、pending save、导入导出、图片/状态大小保护、版本读取、旧 Service Worker 注销 |
| `state-storage.js` | `load/saveGuestState`、用户缓存、云端 load/upsert、flush/retry、export/import |
| `cloud-config.js` | 数据表切换到 `flowtree_user_states`，继续只使用 publishable key |
| `styles.css` | 轻量版本、访客、同步与 auth loading 样式 |
| `version.json` | 本地 fallback 版本；部署时由 Actions 覆盖 |
| `supabase/migrations/001_user_states.sql` | 新表、schema_version、RLS、anon 撤权、旧表数据兼容迁移 |
| `supabase-schema.sql` | SQL Editor 兼容副本 |
| `docs/DATA_MODEL.md` | 当前完整持久化字段、旧键和迁移规则 |
| `docs/DEPLOYMENT.md` | 本地运行、dev→main、自动部署、验证、回滚、Auth URL、SQL 和 Dashboard 设置 |
| `docs/TESTING.md` | 本地自动化与浏览器验收记录、外部待验收项 |
| `DEPLOYMENT.md` | 指向完整部署文档 |
| `README.md` | 更新线上架构、访客/云端、图片限制、测试和部署说明 |
| `tests/state-storage.test.mjs` | 双层存储、pending、upsert、用户行隔离、导入导出测试 |
| `tests/static-release.test.mjs` | 入口、Actions、密钥、Service Worker 与 RLS 静态检查 |

`cloud.js` 未改写；已确认 Supabase client 明确设置 `persistSession`、`autoRefreshToken`、`detectSessionInUrl` 为 `true`。

## Supabase 需要手动执行

在 SQL Editor 执行完整文件：

`supabase/migrations/001_user_states.sql`

脚本可重复执行，并会在旧 `flowtree_user_state` 存在时把较新的旧数据复制到 `flowtree_user_states`。执行后确认：

- `public.flowtree_user_states` 存在；
- RLS 为 Enabled；
- authenticated 只有自己的 select/insert/update 策略；
- anon 没有表权限；
- 不要把 service role key 写入任何前端文件。

## Supabase Dashboard 需要手动设置

Authentication → Providers：启用 Email/Password。

Authentication → URL Configuration：

- Site URL：`https://52d4r4ggjv-boop.github.io/flowtree-web/`
- Redirect URLs：
  - `https://52d4r4ggjv-boop.github.io/flowtree-web/`
  - `https://52d4r4ggjv-boop.github.io/flowtree-web/index.html`
  - `http://localhost:8799/`
  - `http://localhost:8799/index.html`
  - `http://127.0.0.1:8799/`
  - `http://127.0.0.1:8799/index.html`

## GitHub 需要手动设置/解除阻塞

当前 Pages API 显示 `build_type: legacy`、source `main /`。新版需要 Settings → Pages → Source 改为 **GitHub Actions**。

当前环境的 GitHub CLI token 缺少 `workflow` scope，且设备授权端点持续超时，所以 `.github/workflows/pages.yml` 尚不能推送。需要在网络正常的本机终端执行：

```bash
gh auth refresh -h github.com -s workflow
```

完成后回到本任务继续，由 Codex 重新核对远端 main 后推送 `dev`、合并并部署。不要直接 force push；远端与本地早期提交 SHA 不同但基线树相同，应继续使用已准备的安全 Git Data API/正常 fetch 后的合并流程。

## 本地测试结果

- JS 语法检查：通过。
- `node --test tests/*.test.mjs`：8/8 通过，0 失败。
- Pages artifact 本地组装、版本占位替换、YAML 解析：通过。
- 根地址和 `#/doing`：通过。
- 旧 workspace URL 兼容跳转：通过。
- 访客新增任务、刷新恢复、正常删除：通过。
- auth loading、无 session 登录选择、访客提示：通过。
- 导出触发与无 token 结构检查：通过。
- 持续应用控制台错误：未发现。

## 线上测试结果

- 现有正式 URL 的 Pages API 状态为 `built`，最近成功 commit 为 `e12a0670...`。
- 新版 Actions、version.json、资源 404、线上访客/登录/离线同步：尚未部署，因此未声称通过。
- Supabase 双真实账号隔离、跨浏览器恢复：需要先执行 SQL 并提供/创建测试账号后验证。

## 已知限制

- 新图片以内联 base64/JSON 保存，每张约 300KB、每条最多 4 张，完整状态限制约 4MB；旧 Storage path 只做兼容读取。
- 离线冲突采用“本地 pending 优先、随后 upsert”的简单策略，没有多设备字段级合并。
- Supabase SDK 仍从 jsDelivr 加载；完全断网时已打开的页面可继续使用本地状态，但首次加载依赖该 CDN 或进入云端不可用提示。
- 本版不接真实 AI、Electron、移动端或新的 Supabase Storage。

## 后续建议（不在本次继续扩展）

1. 完成 GitHub `workflow` scope 和 Pages Source 设置后部署。
2. 执行 SQL，并按 `docs/TESTING.md` 用两个账号完成外部验收。
3. 全部通过后再创建并推送 `submission-v1` 标签。
4. 数据量接近限制时，再单独规划 Supabase Storage 图片迁移和冲突策略。
