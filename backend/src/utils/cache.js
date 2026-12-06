// Small in-memory TTL cache. It lives in this server process only, so every
// write that changes cached data must call `del`/`clear` on it, and the TTL
// caps how stale a value can get if more than one server instance runs.
export const createCache = ({ ttlMs, maxEntries = 5000 }) => {
  const store = new Map();

  const get = (key) => {
    const hit = store.get(key);
    if (!hit) return undefined;
    if (hit.expires <= Date.now()) {
      store.delete(key);
      return undefined;
    }
    return hit.value;
  };

  const set = (key, value) => {
    // Map keeps insertion order, so the first key is the oldest
    if (store.size >= maxEntries && !store.has(key)) {
      store.delete(store.keys().next().value);
    }
    store.set(key, { value, expires: Date.now() + ttlMs });
    return value;
  };

  // Concurrent misses for the same key share one load instead of each
  // querying the database
  const pending = new Map();
  const wrap = async (key, load) => {
    const cached = get(key);
    if (cached !== undefined) return cached;
    if (pending.has(key)) return pending.get(key);
    const promise = (async () => {
      try {
        // Defer so `promise` is assigned before load() can throw
        const value = await Promise.resolve().then(load);
        // A del() while loading means the value may already be stale
        if (pending.get(key) === promise) set(key, value);
        return value;
      } finally {
        if (pending.get(key) === promise) pending.delete(key);
      }
    })();
    pending.set(key, promise);
    return promise;
  };

  const del = (key) => {
    store.delete(key);
    pending.delete(key);
  };

  const clear = () => {
    store.clear();
    pending.clear();
  };

  return { get, set, wrap, del, clear };
};

// Account state the auth middleware checks on every request
// (role, password_changed_at, is_active), keyed by user id.
export const authUserCache = createCache({ ttlMs: 60 * 1000 });

// The admin's employee list (without per-date fields)
export const employeeListCache = createCache({ ttlMs: 5 * 60 * 1000, maxEntries: 1 });

// Call after any write to a user row
export const invalidateUser = (userId) => {
  if (userId) authUserCache.del(String(userId));
  employeeListCache.clear();
};
