# FlowTree 部署说明

正式地址：<https://52d4r4ggjv-boop.github.io/flowtree-web/>

## 本地运行

在仓库根目录启动任意静态服务器，例如：

```bash
python3 -m http.server 8799
```

然后访问 `http://127.0.0.1:8799/index.html#/doing`。也应使用
`http://localhost:8799/index.html#/doing` 检查 Supabase 的本地 Redirect URL。

## 从 dev 发布到 main

1. 在 `dev` 完成功能与回归测试，并提交阶段 commit。
2. 拉取远端更新，确认 `git status` 干净。
3. 切换到 `main`，使用 `git merge --ff-only dev` 合并已验收版本。
4. 推送 `main`。只有 `main` 的 push 会自动部署。

不要直接在 `main` 开发。`workflow_dispatch` 可以在 GitHub Actions 页面手动重跑同一提交。

## 确认部署成功

1. 打开仓库 Actions，确认 “Deploy FlowTree to GitHub Pages” 的 build、deploy 均为绿色。
2. 打开正式地址和 `index.html#/doing`，确认无静态资源 404。
3. 打开 `version.json`，确认 `commit` 等于本次 `main` commit，`deployedAt` 为本次部署时间。
4. 页面右上角版本信息应与 `version.json` 一致。

## 回滚

在 `main` 上对问题提交执行非破坏性的 `git revert <commit>`，测试后推送。Actions 会自动把回滚后的状态重新部署。不要用 `git reset --hard` 改写已发布历史。

## GitHub Pages 设置

- Settings → Pages → Build and deployment → Source：选择 **GitHub Actions**。
- Settings → Actions → General → Workflow permissions：保持允许 Pages 工作流使用 `GITHUB_TOKEN`。
- `github-pages` environment 如启用保护规则，应允许 `main` 部署。

## Supabase Auth URL 设置

Authentication → URL Configuration：

- Site URL：`https://52d4r4ggjv-boop.github.io/flowtree-web/`
- Redirect URLs：
  - `https://52d4r4ggjv-boop.github.io/flowtree-web/`
  - `https://52d4r4ggjv-boop.github.io/flowtree-web/index.html`
  - `http://localhost:8799/`
  - `http://localhost:8799/index.html`
  - `http://127.0.0.1:8799/`
  - `http://127.0.0.1:8799/index.html`

前端只允许使用 publishable key 或 anon key，禁止使用 service role key。

## DeepSeek Edge Function

首页 AI 不是由 GitHub Pages 直接调用 DeepSeek。浏览器只调用 Supabase Edge Function `flowtree-ai`，函数验证登录 session 后才读取服务端的 `DEEPSEEK_API_KEY`。完整配置、部署和验收步骤见 [`AI_INTEGRATION.md`](AI_INTEGRATION.md)。DeepSeek 密钥不得写入 `cloud-config.js`、GitHub Actions 文件或任何静态资源。

## Supabase 数据库设置

在 Supabase SQL Editor 执行 `supabase/migrations/001_user_states.sql`（仓库根目录的 `supabase-schema.sql` 是同一份兼容副本）。脚本会：

1. 创建 `public.flowtree_user_states`；
2. 开启 RLS 并创建仅允许 `auth.uid() = user_id` 的 select/insert/update 策略；
3. 撤销 `anon` 对表的权限；
4. 如果旧表 `public.flowtree_user_state` 存在，把较新的旧数据复制到新表；
5. 保持脚本可重复执行。

执行后在 Table Editor 确认 RLS 为 Enabled。submission-v1 不创建新的 Storage bucket；新图片以内联压缩数据保存在统一 JSON 状态中，旧 `path` 图片仍保持兼容读取。
