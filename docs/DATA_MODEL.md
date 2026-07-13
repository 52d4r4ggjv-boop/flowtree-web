# FlowTree 数据模型

FlowTree submission-v1 使用一个统一状态对象。登录用户在 `public.flowtree_user_states` 中每人一行，`state` 列保存完整 JSONB；访客和登录用户缓存保存同一结构。

## 顶层字段

| 字段 | 类型 | 用途 |
| --- | --- | --- |
| `schemaVersion` | number | 云端/导入导出的迁移版本，当前为 `1` |
| `version` | number | 旧原型内部版本，保留为 `2` 以兼容既有数据 |
| `projects` | array | 项目/看板及顶层任务顺序、插旗任务 |
| `tasks` | object | 以 task id 为键的任务实体 |
| `histories` | array | 创建、更新、进展、卡点、完成、番茄钟等历史 |
| `pendingAIItems` | array | DeepSeek 整理后等待用户确认的临时内容；确认前不会进入任务树或记事本 |
| `dailyBoard` | object | 当日任务、完成项与置顶顺序 |
| `notes` | array | 全局记录和任务记录，包括富文本与图片 |
| `recentInputs` | array | 首页最近五次输入 |
| `draft` | string | 首页尚未整理的草稿 |
| `timer` | object | 番茄钟状态与恢复所需时间 |
| `workspace` | object | “正在做”工作台的字段覆盖、记录、筛选与展开状态 |
| `preferences` | object | 后续可扩展的用户偏好 |
| `metadata` | object | `lastModifiedAt`、`lastSyncedAt` |
| `ui` | object | 树展开、侧栏、筛选、选中任务等 UI 恢复状态 |

## 项目 `projects[]`

- `id`, `name`, `description`, `status`
- `topLevelTaskIds`：顶层任务顺序
- `currentTaskIds`, `currentTaskId`：正在做/插旗任务，单值字段为旧版兼容
- `createdAt`, `updatedAt`

## 任务 `tasks[id]`

- 标识与层级：`id`, `type`, `projectId`, `parentId`, `childIds`
- 内容：`title`, `nextAction`, `valueReason`, `rawInput`, `source`
- 状态：`status`, `urgency`, `valueLevel`, `valueTags`
- 时间：`plannedDate`, `plannedTime`, `deadlineDate`, `deadlineTime`, `createdAt`, `updatedAt`, `completedAt`

`childIds` 的数组顺序就是树内排序。拖拽改层级、移动与完成操作必须先修改此统一状态，再调用 `saveState()`。

## 记录 `notes[]`

- `id`, `content`, `contentHtml`, `tags`
- `taskId`, `projectId`
- `images[]`：新图片以内联压缩 `dataUrl` 保存；旧数据的 `path` 字段继续可读
- `createdAt`, `updatedAt`

富文本在写入和读取时均经过白名单清理。新增图片每条记录最多 4 张，压缩后单张不超过约 300KB。完整 JSON 超过 4MB 时会阻止本次保存并提示用户导出/清理。后续如迁移到 Supabase Storage，必须保留 `dataUrl` 与旧 `path` 的兼容读取过程。

## 工作台 `workspace`

- `foregroundId`, `selectedTaskId`
- `itemFields`：按工作台项目 id 保存用户覆盖字段
- `records`, `contextCards`
- `searchOpen`, `recordSearch`, `recordFilter`, `recentSearches`
- `composerItemId`, `editingField`, `expandedRecordIds`

旧键 `flowtree_workspace_demo_v0` 只用于一次兼容迁移；新修改不再维护第二份永久状态。

## 每日与界面恢复

`dailyBoard` 包含 `date`, `todayTaskIds`, `completedTaskIds`, `pinnedTaskIds`。`ui` 包含 `expandedTaskIds`, `expandedCompletedTaskIds`, `sidebarCollapsed`, `selectedTaskByProject`, `activityScope`, `activityFilter`, `notesView`, `noteTag`, `noteSearch`, `noteManualTags`, `carryoverPromptedFor`。

## 本地键

- `flowtree_guest_state_v3`：当前访客状态；首次进入为空，只保存该浏览器中新创建的访客数据
- `flowtree_state_v2`：旧版访客数据，只作为登录账户的一次兼容迁移来源，不自动载入新访客模式
- `flowtree_state_v2_<userId>`：登录用户本地缓存
- `flowtree_pending_save_v1_<userId>`：存在即表示本地有待同步修改
- `flowtree_import_rollback_v1`（sessionStorage）：导入前临时回滚副本
- `flowtree_state_v1`、`flowtree_workspace_demo_v0`：旧版只读迁移来源，不主动删除，也不自动载入新访客模式
- Supabase Auth 自己维护的 session 键不属于应用状态，导出时不会包含

## 规范化和迁移

- `createDefaultState()`：创建不含用户内容的安全空状态
- `validateState(rawState)`：拒绝结构错误或未来 schema
- `migrateState(rawState)`：迁移 v1 原型并补 `schemaVersion`
- `normalizeState(rawState)`：补齐缺失字段、清理富文本并恢复数组/对象默认值

云端读取、localStorage 读取和 JSON 导入都必须经过校验、迁移和规范化后才能替换内存状态。
