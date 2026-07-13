import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("the main page is the only application entry", async () => {
  const [index, legacy] = await Promise.all([read("index.html"), read("workspace-demo.html")]);
  assert.match(index, /state-storage\.js\?v=__FLOWTREE_VERSION__/);
  assert.match(index, /app\.js\?v=__FLOWTREE_VERSION__/);
  assert.doesNotMatch(index, /(?:src|href)="\//);
  assert.match(legacy, /location\.replace\("index\.html" \+ hash\)/);
  assert.doesNotMatch(legacy, /app\.js/);
});

test("GitHub Pages workflow deploys only main with official actions", async () => {
  const workflow = await read(".github/workflows/pages.yml");
  assert.match(workflow, /branches:\s*\n\s*- main/);
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /actions\/configure-pages@v5/);
  assert.match(workflow, /actions\/upload-pages-artifact@v4/);
  assert.match(workflow, /actions\/deploy-pages@v4/);
  assert.match(workflow, /pages: write/);
  assert.match(workflow, /id-token: write/);
  assert.match(workflow, /version\.json/);
});

test("browser cloud configuration is publishable-only and persistent", async () => {
  const [cloud, config, app, storage] = await Promise.all([
    read("cloud.js"),
    read("cloud-config.js"),
    read("app.js"),
    read("state-storage.js"),
  ]);
  assert.match(cloud, /persistSession:\s*true/);
  assert.match(cloud, /autoRefreshToken:\s*true/);
  assert.match(cloud, /detectSessionInUrl:\s*true/);
  assert.match(config, /sb_publishable_/);
  assert.match(config, /stateTable:\s*"flowtree_user_states"/);
  assert.equal(/service[_ -]?role/i.test([cloud, config, app, storage].join("\n")), false);
  assert.doesNotMatch(app, /serviceWorker\.register/);
  assert.match(app, /registration\.unregister/);
});

test("state schema, storage API, and RLS migration are present", async () => {
  const [app, storage, migration] = await Promise.all([
    read("app.js"),
    read("state-storage.js"),
    read("supabase/migrations/001_user_states.sql"),
  ]);
  for (const functionName of ["createDefaultState", "normalizeState", "migrateState", "validateState"]) {
    assert.match(app, new RegExp(`function ${functionName}\\(`));
  }
  for (const functionName of [
    "loadGuestState",
    "saveGuestState",
    "loadUserCache",
    "saveUserCache",
    "loadCloudState",
    "saveCloudState",
    "flushPendingSave",
    "retryPendingSave",
    "exportState",
    "importState",
  ]) {
    assert.match(storage, new RegExp(`function ${functionName}\\(`));
  }
  assert.match(migration, /alter table public\.flowtree_user_states enable row level security/);
  assert.match(migration, /using \(\(select auth\.uid\(\)\) = user_id\)/);
  assert.match(migration, /with check \(\(select auth\.uid\(\)\) = user_id\)/);
  assert.match(migration, /revoke all on table public\.flowtree_user_states from anon/);
  assert.match(storage, /flowtree_guest_state_v3/);
  assert.match(app, /function createEmptyGuestState\(\)/);
  assert.match(app, /const initial = createEmptyGuestState\(\)/);
  assert.match(app, /const CURRENT_SCHEMA_VERSION = 3/);
});

test("task value scoring is removed from state, UI, and AI", async () => {
  const [app, edgeFunction] = await Promise.all([
    read("app.js"),
    read("supabase/functions/flowtree-ai/index.ts"),
  ]);
  const removedFields = /valueLevel|valueTags|valueReason|valueLabels/;
  assert.doesNotMatch(app, removedFields);
  assert.doesNotMatch(edgeFunction, removedFields);
  assert.doesNotMatch(app, /价值/);
});

test("focus timer is removed and workspace completion flows are wired", async () => {
  const [app, styles, edgeFunction] = await Promise.all([
    read("app.js"),
    read("styles.css"),
    read("supabase/functions/flowtree-ai/index.ts"),
  ]);
  assert.doesNotMatch(app, /state\.timer|makeTimerState|renderTimerPanel|data-action="start-timer"/);
  assert.doesNotMatch(styles, /timer-panel|timer-readout|timer-settings|timer-controls/);
  assert.match(app, /history\?\.type !== "pomodoro"/);
  assert.match(app, /cloudRecord\.schemaVersion < CURRENT_SCHEMA_VERSION/);
  assert.match(app, /data-action="workspace-toggle-full-tree"/);
  assert.match(app, /function renderWorkspaceFullTaskTree\(/);
  assert.match(app, /function removePending\(itemId\)[\s\S]*?navigate\("daily"\)[\s\S]*?本次整理已完成/);
  assert.doesNotMatch(app, />标记断点</);
  assert.match(app, /data-action="workspace-complete-session"/);
  assert.match(app, /function createWorkspaceCompletionRecord\(/);
  assert.match(app, /source: "workspace-completion"/);
  assert.match(app, /mode: "workspace_complete"/);
  assert.match(edgeFunction, /makeWorkspaceCompletionPrompt/);
  assert.match(edgeFunction, /mode === "workspace_complete"/);
});

test("new signed-in users start with an empty personal state", async () => {
  const app = await read("app.js");
  assert.match(app, /state = cachedState \|\| createDefaultState\(\)/);
  assert.doesNotMatch(app, /state = cachedState \|\| legacyState \|\| createInitialState\(\)/);
  assert.match(app, /function getWorkspaceItems\(\) \{\s*const sourceItems = state\.projects\.flatMap/);
  assert.doesNotMatch(app, /const sourceItems = isGuestMode/);
});

test("DeepSeek is called only through an authenticated Edge Function", async () => {
  const [app, edgeFunction, supabaseConfig, aiDocs] = await Promise.all([
    read("app.js"),
    read("supabase/functions/flowtree-ai/index.ts"),
    read("supabase/config.toml"),
    read("docs/AI_INTEGRATION.md"),
  ]);
  assert.match(app, /functions\.invoke\("flowtree-ai"/);
  assert.doesNotMatch(app, /api\.deepseek\.com/);
  assert.match(edgeFunction, /Deno\.env\.get\("DEEPSEEK_API_KEY"\)/);
  assert.match(edgeFunction, /https:\/\/api\.deepseek\.com\/chat\/completions/);
  assert.match(edgeFunction, /deepseek-v4-flash/);
  assert.match(edgeFunction, /\/auth\/v1\/user/);
  assert.match(edgeFunction, /AUTH_REQUIRED/);
  assert.match(edgeFunction, /response_format:\s*\{ type: "json_object" \}/);
  assert.match(edgeFunction, /AI_KEY_INVALID/);
  assert.match(edgeFunction, /AI_BALANCE_EMPTY/);
  assert.match(app, /DeepSeek 密钥无效/);
  assert.match(supabaseConfig, /\[functions\.flowtree-ai\]/);
  assert.match(supabaseConfig, /verify_jwt = true/);
  assert.doesNotMatch([app, edgeFunction, aiDocs].join("\n"), /sk-[A-Za-z0-9_-]{20,}/);
});
