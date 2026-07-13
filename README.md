# FlowTree 网页应用

这是 FlowTree 任务树洞的可部署静态单页应用。它支持访客模式，也可以接入 Supabase，启用邮箱密码登录、云端保存、跨设备同步、用户数据隔离和由 DeepSeek 驱动的 AI 整理。

## 运行

直接用浏览器打开 `index.html`，或在本目录启动静态服务：

```bash
python3 -m http.server 8799
```

访问：

```text
http://127.0.0.1:8799/index.html#/doing
```

## 页面

顶部导航包含：

1. 首页：脑内输入、语音入口、最近 5 条输入、草稿保存。
2. 正在做：集中显示每个看板中被插旗的当前任务。
3. 今日任务：仅保留“今天要推进”和“已完成”。
4. 总任务看板：长期项目列表，今日任务更多的看板优先。
5. 记事本：汇总想法、情绪、资料、决策和复盘，支持标签总览与搜索。

点击总任务看板或今日任务后，会进入独立的具体任务看板。

AI 待确认不是一级页面。它只在首页执行 AI 整理后作为临时确认流程出现，确认后的任务进入看板，其他内容进入记事本。

## 导航与用户动线

顶部导航只表达五个稳定的一级分区：

1. 首页：捕捉脑内输入，并发起 AI 整理。
2. 正在做：查看所有插旗任务并进入具体任务。
3. 今日任务：执行今天要推进的任务。
4. 总任务看板：选择或创建长期任务空间。
5. 记事本：查看和管理全部记录。

以下内容属于流程或详情状态，不占用一级导航，也不会让某个一级导航保持选中：

- AI 整理确认：`首页 → AI 整理 → 确认本次整理 → 任务看板 / 记事本`。
- 具体任务看板：`总任务看板或今日任务 → 具体任务看板 → 当前任务`。

具体任务看板使用页面内面包屑表达位置：

```text
返回来源 / 总任务看板名称 / 父任务 / 当前任务
```

返回来源由实际入口决定。从今日任务进入就返回今日任务，从总任务看板进入就返回总任务看板；通过其他一级页面的运行中番茄钟进入时，也返回原页面。刷新或直接打开具体任务地址时，默认返回总任务看板。

顶部左箭头在所有页面提供“返回上一个界面”。具体任务页中，项目和父任务面包屑也可以点击跳转。

## 具体任务看板

- 左侧是可折叠任务树导航。
- 中间是面积最大的当前任务画板。
- 支持无限层级任务，前三层使用不同视觉权重。
- 每个看板只能插旗一个当前任务，插旗不改变任务位置。
- 已完成任务保留在原位置并默认折叠。
- 选中任意层级任务后，中间显示该任务专属记事区，可保存文字、图片和标签。
- 任务记录同时出现在全局记事本，并保留对应任务入口。
- 单条任务记录最多添加 4 张图片；图片会压缩到约 300KB 内并进入统一状态，登录用户可随 JSONB 状态同步。
- “任务设置”可配置计划日期/时间、截止日期/时间、价值和紧急程度。
- 计划日期设为今天时自动加入今日任务；“加入今日”也会把计划日期设为今天。
- 截止日期仅用于提示，不会自动加入今日任务。
- “复盘一下”只在任务完成后出现。
- 活动记录通过右侧临时抽屉查看。
- 番茄钟支持自定义专注/休息时长、暂停、重置和刷新恢复。

## 记事本

所有页面右下角都有快速记录入口，完整内容可在“记事本”查看。

- 支持“全部备注”和“按标签”视图。
- 正文内可直接输入 `#标签`。
- 标签可自动识别、补充和删除。
- 支持搜索、编辑和删除。
- AI 提取出的想法、情绪、资料和决策确认后进入记事本。

## 数据存储与迁移

访客数据保存在浏览器 `localStorage`：

```text
flowtree_guest_state_v3
```

首次进入访客模式时：

- 从不含项目、任务和记录的空白状态开始。
- 访客自己创建的内容会继续保存在当前浏览器，刷新后可以恢复。
- 旧 `flowtree_state_v1/v2` 和旧工作台数据不会自动载入访客模式，也不会被删除。
- “清空访客数据”只清空新的访客空间，不影响旧备份或登录账户。

配置 Supabase 后仍可选择访客模式；登录后：

- 用户使用邮箱和密码注册、登录。
- 每个账户的数据保存到 `flowtree_user_states`，并由 Row Level Security 隔离。
- 每个账户使用独立的本地缓存，断网时仍可读取最近一次数据。
- 恢复网络或重新聚焦页面时，会检查云端的新版本。
- 旧 `flowtree_state_v2` 数据只会在第一个账户首次登录时迁移一次。
- 新任务记录图片以内联压缩数据保存在统一 JSON 中；旧 Storage `path` 数据继续兼容读取。

### 启用云端

1. 创建 Supabase 项目。
2. 在 Supabase SQL Editor 执行 `supabase/migrations/001_user_states.sql`（`supabase-schema.sql` 是兼容副本）。
3. 在项目设置中复制 Project URL 和前端可用的 publishable/anon key。
4. 填入 `cloud-config.js`：

```js
window.FLOWTREE_CONFIG = {
  supabaseUrl: "https://YOUR_PROJECT.supabase.co",
  supabaseAnonKey: "YOUR_PUBLISHABLE_OR_ANON_KEY",
  stateTable: "flowtree_user_states",
  imageBucket: "flowtree-task-images", // 仅用于兼容旧图片路径
};
```

5. 在 Supabase Authentication 的 URL Configuration 中，把正式网站地址加入 Site URL 和 Redirect URLs。
6. GitHub 仓库 Settings → Pages 的 Source 选择 GitHub Actions；push `main` 后由 `.github/workflows/pages.yml` 自动部署。
7. 按 [`docs/AI_INTEGRATION.md`](docs/AI_INTEGRATION.md) 在 Supabase 配置 DeepSeek secret 并部署 `flowtree-ai` Edge Function。AI 功能只对登录用户开放。

完整部署和回滚说明见 [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)，统一状态字段见 [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md)。

`service_role` key 拥有绕过 RLS 的权限，禁止写入 `cloud-config.js` 或任何浏览器代码。

## 后续能力

以下能力已进入后续计划，当前数据结构和界面已为其预留扩展位置：

1. 语音转写 API。
2. 任务树拖拽排序。
3. 拖拽改变父子关系和整分支移动。
4. 手机网页适配。
5. SwiftUI iOS App。

真实 AI 已通过 Supabase Edge Function 接入，DeepSeek API Key 只允许保存在 Supabase secret 中。

## 回归检查

运行以下命令执行存储和发布静态检查：

```bash
node --test tests/*.test.mjs
```

测试覆盖：

- 访客缓存、用户缓存、待同步标记和云端 upsert。
- 两个用户 id 的云端行隔离。
- 无效导入拒绝和导出认证信息排除。
- 唯一入口、GitHub Pages 工作流、浏览器密钥与 RLS 静态检查。
- 五个一级页面和具体任务看板渲染。
- AI 任务/其他分区。
- 今日两栏。
- 无限层级任务和分支完成。
- 记事本标签提取。
