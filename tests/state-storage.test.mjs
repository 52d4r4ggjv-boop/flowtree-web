import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

class MemoryStorage {
  #values = new Map();

  getItem(key) {
    return this.#values.has(key) ? this.#values.get(key) : null;
  }

  setItem(key, value) {
    this.#values.set(key, String(value));
  }

  removeItem(key) {
    this.#values.delete(key);
  }
}

function makeState(title = "task") {
  return {
    schemaVersion: 1,
    version: 2,
    projects: [],
    tasks: { one: { id: "one", title } },
    notes: [],
    workspace: {},
    metadata: {},
  };
}

async function createStorage() {
  const source = await readFile(new URL("../state-storage.js", import.meta.url), "utf8");
  const localStorage = new MemoryStorage();
  const context = vm.createContext({ window: {}, localStorage, console });
  vm.runInContext(source, context, { filename: "state-storage.js" });
  return { storage: context.window.FlowTreeStorage, localStorage };
}

function createFakeCloud() {
  const rows = new Map();
  return {
    rows,
    client: {
      from(table) {
        assert.equal(table, "flowtree_user_states");
        const query = {
          payload: null,
          userId: null,
          select() {
            return this;
          },
          eq(column, value) {
            assert.equal(column, "user_id");
            this.userId = value;
            return this;
          },
          maybeSingle() {
            return Promise.resolve({ data: rows.get(this.userId) || null, error: null });
          },
          upsert(payload, options) {
            assert.equal(options.onConflict, "user_id");
            this.payload = structuredClone(payload);
            rows.set(payload.user_id, structuredClone(payload));
            return this;
          },
          single() {
            return Promise.resolve({ data: { updated_at: this.payload.updated_at }, error: null });
          },
        };
        return query;
      },
    },
  };
}

function configure(storage, client = null) {
  storage.configure({
    normalizeState: (state) => structuredClone(state),
    validateState: (state) => Boolean(state?.tasks && Array.isArray(state?.projects)),
    serializeState: (state) => structuredClone(state),
    getClient: () => client,
    getTable: () => "flowtree_user_states",
    getSchemaVersion: () => 1,
  });
}

test("guest state round-trips without authentication data", async () => {
  const { storage } = await createStorage();
  configure(storage);
  storage.saveGuestState(makeState("guest task"));
  assert.equal(storage.loadGuestState().tasks.one.title, "guest task");

  const exported = storage.exportState(storage.loadGuestState());
  assert.equal(exported.schemaVersion, 1);
  assert.equal(exported.state.tasks.one.title, "guest task");
  assert.equal(JSON.stringify(exported).includes("access_token"), false);
});

test("guest storage starts in a new namespace without importing legacy state", async () => {
  const { storage, localStorage } = await createStorage();
  configure(storage);
  localStorage.setItem("flowtree_state_v2", JSON.stringify(makeState("legacy task")));

  assert.equal(storage.keys.guest, "flowtree_guest_state_v3");
  assert.equal(storage.loadGuestState(), null);

  storage.saveGuestState(makeState("new guest task"));
  assert.equal(storage.loadGuestState().tasks.one.title, "new guest task");
  assert.equal(JSON.parse(localStorage.getItem("flowtree_state_v2")).tasks.one.title, "legacy task");
});

test("user cache records pending work until a cloud upsert succeeds", async () => {
  const { storage } = await createStorage();
  const cloud = createFakeCloud();
  configure(storage, cloud.client);

  storage.saveUserCache("user-a", makeState("pending"));
  assert.equal(storage.hasPendingSave("user-a"), true);
  await storage.flushPendingSave("user-a");
  assert.equal(storage.hasPendingSave("user-a"), false);
  assert.equal(cloud.rows.get("user-a").state.tasks.one.title, "pending");
  assert.equal(cloud.rows.get("user-a").schema_version, 1);
});

test("cloud rows remain isolated by user id", async () => {
  const { storage } = await createStorage();
  const cloud = createFakeCloud();
  configure(storage, cloud.client);

  await storage.saveCloudState("user-a", makeState("alpha"));
  await storage.saveCloudState("user-b", makeState("beta"));

  const alpha = await storage.loadCloudState("user-a");
  const beta = await storage.loadCloudState("user-b");
  assert.equal(alpha.state.tasks.one.title, "alpha");
  assert.equal(beta.state.tasks.one.title, "beta");
  assert.equal(cloud.rows.size, 2);
});

test("invalid imports are rejected before state replacement", async () => {
  const { storage } = await createStorage();
  configure(storage);
  assert.throws(() => storage.importState('{"not":"flowtree"}'), /not valid FlowTree data/);
  assert.equal(storage.importState(storage.exportState(makeState("valid"))).tasks.one.title, "valid");
});
