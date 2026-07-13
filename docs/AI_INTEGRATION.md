# FlowTree DeepSeek 接入说明

## 架构与权限

首页把本次输入和精简后的现有项目/未完成任务上下文发送到 Supabase Edge Function `flowtree-ai`。Edge Function 验证 Supabase 登录 session，再从服务端环境变量读取 DeepSeek 密钥并调用 DeepSeek。浏览器、GitHub Pages artifact、`version.json` 和用户数据导出中都不包含密钥。

访客不能调用真实 AI：这样可以防止公开网站被匿名请求消耗额度。访客草稿会继续保存在当前浏览器，登录后可以直接整理。AI 结果先进入 `pendingAIItems`，必须由用户确认后才进入任务树或记事本。

## 首次配置

如果密钥曾经出现在聊天、截图或其他非密钥管理工具里，先在 DeepSeek 控制台撤销它并创建新密钥。只把新密钥保存到 Supabase Dashboard：

1. 打开 Supabase 项目 `fvutzkogqyemoxkfvdzd`。
2. 进入 **Edge Functions → Secrets**（不同 Dashboard 版本也可能位于 Project Settings 的 Edge Functions 区域）。
3. 新增 secret：名称为 `DEEPSEEK_API_KEY`，值为新的 DeepSeek API key。
4. 可选新增 `DEEPSEEK_MODEL=deepseek-v4-flash`。未设置时函数也会使用 `deepseek-v4-flash`。

不要创建名为 `DEEPSEEK_API_KEY` 的前端配置，不要把它填入 `cloud-config.js`，也不要使用 Supabase service role key 调用此函数。

## 部署函数

安装并登录 Supabase CLI 后，在仓库根目录执行：

```bash
supabase login
supabase link --project-ref fvutzkogqyemoxkfvdzd
supabase functions deploy flowtree-ai --no-verify-jwt
```

`--no-verify-jwt` 是有意设置：函数需要正确响应浏览器预检，并在函数内部调用 Supabase Auth `/auth/v1/user` 验证真实用户 access token。缺少或无效 token 仍会返回 `401`，访客无法调用 DeepSeek。

也可以在本地通过不提交的环境文件测试：

```bash
cp supabase/functions/.env.example supabase/functions/.env.local
supabase functions serve flowtree-ai --env-file supabase/functions/.env.local --no-verify-jwt
```

把真实密钥只填入 `.env.local`。该文件已被 `.gitignore` 排除。

## 验收

1. 未登录进入访客模式，在首页输入内容并点击“AI 整理”：应提示登录，草稿仍在。
2. 登录后输入同时包含任务、想法和情绪的中文内容，点击“AI 整理”：按钮显示“正在整理…”，完成后进入“确认本次整理”。
3. 在确认页检查任务、非任务内容、项目匹配、紧急程度和下一步，再分别确认进入任务树或记事本。
4. 临时把 `DEEPSEEK_API_KEY` secret 改为无效值：页面应显示可理解的失败提示，草稿不得清空。
5. 恢复 secret 后再次请求；一分钟内超过 8 次时应收到限流提示。
6. 在浏览器 Network 面板确认请求目标是 Supabase `functions/v1/flowtree-ai`，而不是 `api.deepseek.com`。

## 维护约束

- 用户输入上限为 6000 个字符，每次最多返回 12 项。
- 当前使用 DeepSeek JSON Output，并关闭思考模式以降低结构化整理的延迟和费用。
- 当前每用户每分钟 8 次的限流是 Edge Function 实例内的轻量保护；如果未来公开扩大使用，应增加数据库级配额和用量审计。
- Edge Function 只返回整理结果和模型名，不向浏览器返回上游错误正文、密钥或认证信息。
