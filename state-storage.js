(function initializeFlowTreeStorage() {
  const GUEST_STATE_KEY = "flowtree_guest_state_v3";
  const USER_CACHE_PREFIX = "flowtree_state_v2_";
  const PENDING_SAVE_PREFIX = "flowtree_pending_save_v1_";

  let options = {
    normalizeState: (state) => state,
    validateState: (state) => Boolean(state && typeof state === "object" && !Array.isArray(state)),
    serializeState: (state) => state,
    getClient: () => null,
    getTable: () => "flowtree_user_states",
    getSchemaVersion: () => 1,
  };

  function configure(nextOptions = {}) {
    options = { ...options, ...nextOptions };
  }

  function parseStoredState(raw, label) {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (!options.validateState(parsed)) throw new Error(`${label} is not valid FlowTree state`);
      return options.normalizeState(parsed);
    } catch (error) {
      console.warn(`${label} could not be loaded`, error);
      return null;
    }
  }

  function prepareState(state) {
    const serialized = options.serializeState(options.normalizeState(state));
    if (!options.validateState(serialized)) throw new Error("FlowTree state validation failed");
    return serialized;
  }

  function userCacheKey(userId) {
    return `${USER_CACHE_PREFIX}${userId}`;
  }

  function pendingSaveKey(userId) {
    return `${PENDING_SAVE_PREFIX}${userId}`;
  }

  function loadGuestState() {
    return parseStoredState(localStorage.getItem(GUEST_STATE_KEY), "Guest state");
  }

  function saveGuestState(state) {
    localStorage.setItem(GUEST_STATE_KEY, JSON.stringify(prepareState(state)));
    return true;
  }

  function loadUserCache(userId) {
    if (!userId) return null;
    return parseStoredState(localStorage.getItem(userCacheKey(userId)), "User cache");
  }

  function saveUserCache(userId, state, { markPending = true } = {}) {
    if (!userId) throw new Error("A user id is required to save user cache");
    localStorage.setItem(userCacheKey(userId), JSON.stringify(prepareState(state)));
    if (markPending) {
      localStorage.setItem(pendingSaveKey(userId), JSON.stringify({ pendingAt: new Date().toISOString() }));
    }
    return true;
  }

  function hasPendingSave(userId) {
    return Boolean(userId && localStorage.getItem(pendingSaveKey(userId)));
  }

  function clearPendingSave(userId) {
    if (userId) localStorage.removeItem(pendingSaveKey(userId));
  }

  async function loadCloudState(userId) {
    const client = options.getClient();
    if (!client || !userId) throw new Error("Cloud storage is not ready");
    const { data, error } = await client
      .from(options.getTable())
      .select("state, schema_version, updated_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    if (!data?.state || !Object.keys(data.state).length) {
      return { exists: false, state: null, schemaVersion: null, updatedAt: "" };
    }
    if (!options.validateState(data.state)) throw new Error("Cloud state validation failed");
    return {
      exists: true,
      state: options.normalizeState(data.state),
      schemaVersion: Number(data.schema_version || data.state.schemaVersion || 1),
      updatedAt: data.updated_at || "",
    };
  }

  async function saveCloudState(userId, state) {
    const client = options.getClient();
    if (!client || !userId) throw new Error("Cloud storage is not ready");
    const prepared = prepareState(state);
    const payload = {
      user_id: userId,
      state: prepared,
      schema_version: Number(prepared.schemaVersion || options.getSchemaVersion()),
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await client
      .from(options.getTable())
      .upsert(payload, { onConflict: "user_id" })
      .select("updated_at")
      .single();
    if (error) throw error;
    clearPendingSave(userId);
    return { updatedAt: data?.updated_at || payload.updated_at };
  }

  async function flushPendingSave(userId, state = null) {
    if (!userId) return false;
    const pendingState = state ? options.normalizeState(state) : loadUserCache(userId);
    if (!pendingState) return false;
    await saveCloudState(userId, pendingState);
    return true;
  }

  async function retryPendingSave(userId) {
    if (!hasPendingSave(userId)) return false;
    return flushPendingSave(userId);
  }

  function exportState(state, metadata = {}) {
    const prepared = prepareState(state);
    return {
      app: "FlowTree",
      schemaVersion: Number(prepared.schemaVersion || options.getSchemaVersion()),
      exportedAt: new Date().toISOString(),
      metadata,
      state: prepared,
    };
  }

  function importState(rawState) {
    const payload = typeof rawState === "string" ? JSON.parse(rawState) : rawState;
    const candidate = payload?.state || payload?.data?.state || payload;
    if (!options.validateState(candidate)) throw new Error("The imported file is not valid FlowTree data");
    return options.normalizeState(candidate);
  }

  window.FlowTreeStorage = {
    configure,
    loadGuestState,
    saveGuestState,
    loadUserCache,
    saveUserCache,
    loadCloudState,
    saveCloudState,
    flushPendingSave,
    retryPendingSave,
    hasPendingSave,
    clearPendingSave,
    exportState,
    importState,
    keys: {
      guest: GUEST_STATE_KEY,
      userCachePrefix: USER_CACHE_PREFIX,
      pendingSavePrefix: PENDING_SAVE_PREFIX,
    },
  };
})();
