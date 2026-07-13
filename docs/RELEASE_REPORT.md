# FlowTree submission-v1 交付报告（Release Candidate）

状态：实现、本地验收、Supabase SQL 和 GitHub Pages Actions 部署已完成；双真实账号云端验收仍受邮箱确认限制，因此尚未创建 `submission-v1` 标签。

## 版本

- 版本名：`flowtree-v1`
- 本地发布候选提交：`6c0397c`（`dev`）
- 应用发布基线（PR #1 merge）：`195bca90272277f5cf13b8488cd880ca45aaa3ce`
- 正式 URL：<https://52d4r4ggjv-boop.github.io/flowtree-web/>
- 应用发布基线已由 GitHub Pages Actions 于 2026-07-13 部署成功；后续仅更新验收文档时，完整部署 SHA 会随文档提交前进。

## 实际修改文件

| 文件 | 修改内容 |
| --- | --- |
| `.github/workflows/pages.yml` | main push/手动触发、官方 Pages artifact/deploy actions、权限、concurrency、必需文件检查、version.json、SHA cache busting |
| `.gitignore` | 忽略本地 zip、`_site` 和系统文件 |
| `index.html` | 唯一正式入口、访客提示、auth loading、同步重试、版本展示、统一存储脚本 |
| `workspace-demo.html` | 改为映射旧 hash 的轻量兼容跳转，不再加载第二套业务代码 |
| `app.js` | session 恢复、空白访客初始化、访客真实工作台、统一 schema、工作台迁移、离线/云端同步、pending save、导入导出、图片/状态大小保护、版本读取、旧 Service Worker 注销 |
| `state-storage.js` | 独立 `flowtree_guest_state_v3`、`load/saveGuestState`、用户缓存、云端 load/upsert、flush/retry、export/import |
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

## Supabase SQL

已在 SQL Editor 执行完整文件：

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

## GitHub Pages 与 Actions

已完成：

- GitHub CLI 获得 `workflow` scope；
- 远端 `dev` 建立并通过 PR #1 合并到 `main`；
- Pages Source 切换为 **GitHub Actions**；
- workflow run `29227566930` 的 build/deploy jobs 均成功；
- deployment `5419909935` 状态为 `success`，环境 URL 为正式地址；
- Pages API 状态为 `built`、`build_type: workflow`、HTTPS enforced。

## 本地测试结果

- JS 语法检查：通过。
- `node --test tests/*.test.mjs`：10/10 通过，0 失败。
- Pages artifact 本地组装、版本占位替换、YAML 解析：通过。
- 根地址和 `#/doing`：通过。
- 旧 workspace URL 兼容跳转：通过。
- 访客新增任务、刷新恢复、正常删除：通过。
- auth loading、无 session 登录选择、访客提示：通过。
- 导出触发与无 token 结构检查：通过。
- 持续应用控制台错误：未发现。

## 线上测试结果

- GitHub Actions build/deploy：通过，首个应用发布基线 commit 为 `195bca90272277f5cf13b8488cd880ca45aaa3ce`。
- 实际 Pages artifact：入口、`app.js`、`state-storage.js`、`styles.css`、兼容入口和文档均存在。
- `version.json`：版本 `flowtree-v1`、commit `195bca90272277f5cf13b8488cd880ca45aaa3ce`、部署时间 `2026-07-13T05:56:45Z`。
- cache busting：主要 JS/CSS 均使用完整部署 SHA，未残留版本占位符。
- 实际部署 artifact 浏览器回归：根路由、访客新增、刷新恢复、删除、旧 URL 跳转、版本显示和控制台检查通过。
- 当前执行环境直连 `github.io` 时 TLS/页面导航超时；GitHub deployment API 明确返回正式环境 `success`，但未声称完成真实公网浏览器交互。
- Supabase 表存在，未登录 REST 请求返回 401 permission denied，匿名读取保护通过。
- Auth 公开配置显示 Email 已启用、signup 未禁用、`mailer_autoconfirm: false`。保留测试域注册被拒绝且未创建账号；为避免向不相关真实邮箱发送确认邮件，双真实账号隔离、跨浏览器恢复仍待专用账号验证。

## 已知限制

- 新图片以内联 base64/JSON 保存，每张约 300KB、每条最多 4 张，完整状态限制约 4MB；旧 Storage path 只做兼容读取。
- 离线冲突采用“本地 pending 优先、随后 upsert”的简单策略，没有多设备字段级合并。
- Supabase SDK 仍从 jsDelivr 加载；完全断网时已打开的页面可继续使用本地状态，但首次加载依赖该 CDN 或进入云端不可用提示。
- 首页真实 AI 已实现为 Supabase Edge Function → DeepSeek；生产调用仍需先在 Supabase 配置 `DEEPSEEK_API_KEY` 并部署函数，AI 仅对登录用户开放。
- 本版不接 Electron、移动端或新的 Supabase Storage。

## 后续建议（不在本次继续扩展）

1. 提供两个已确认的专用测试账号，或临时关闭邮箱确认后，按 `docs/TESTING.md` 完成双账号外部验收。
2. 从普通网络浏览器打开正式 URL，补充真实公网交互确认。
3. 全部通过后再创建并推送 `submission-v1` 标签。
4. 数据量接近限制时，再单独规划 Supabase Storage 图片迁移和冲突策略。
5. 按 `docs/AI_INTEGRATION.md` 配置已轮换的 DeepSeek key、部署 `flowtree-ai`，再用真实登录账号完成一次线上 AI 整理验收。
