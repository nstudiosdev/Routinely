// Session token storage. localStorage key is pinned: `rc-session`.
// Falls back to an in-memory slot when `localStorage` is unavailable
// (SSR prerender, disabled storage) so imports never throw on the server.

const KEY = "rc-session";

let memory: string | null = null;

function storage(): Storage | null {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch {
    // No Web Storage in this environment — use the memory fallback.
  }
  return null;
}

export function getToken(): string | null {
  const store = storage();
  if (store) {
    try {
      return store.getItem(KEY);
    } catch {
      return memory;
    }
  }
  return memory;
}

export function setToken(token: string): void {
  memory = token;
  const store = storage();
  if (store) {
    try {
      store.setItem(KEY, token);
    } catch {
      // Quota or access errors keep the memory copy only.
    }
  }
}

export function clearToken(): void {
  memory = null;
  const store = storage();
  if (store) {
    try {
      store.removeItem(KEY);
    } catch {
      // Memory copy is already cleared above.
    }
  }
}
