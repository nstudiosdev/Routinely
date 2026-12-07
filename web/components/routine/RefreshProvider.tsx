// Routine refresh bus (Task 6 consumes this).
//
// All routine state is server-derived: the grid loads from
// `GET /api/routines/latest`, and any mutation elsewhere (chat `changes`,
// generate/regenerate/accept) triggers a refetch by calling `refresh()` from
// `useRoutineRefresh()`. The `version` counter is the effect dependency —
// every bump re-runs the grid load.

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export interface RoutineRefresh {
  version: number;
  refresh: () => void;
}

const RoutineRefreshContext = createContext<RoutineRefresh>({
  version: 0,
  refresh: () => {},
});

export function RefreshProvider({ children }: { children: ReactNode }): React.ReactElement {
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => {
    setVersion((previous) => previous + 1);
  }, []);
  const value = useMemo(() => ({ version, refresh }), [version, refresh]);
  return (
    <RoutineRefreshContext.Provider value={value}>
      {children}
    </RoutineRefreshContext.Provider>
  );
}

export function useRoutineRefresh(): RoutineRefresh {
  return useContext(RoutineRefreshContext);
}

// Headless contract for the grid tests (no DOM renderer installed — Task 3
// precedent): the same version-bump semantics without React.
export function createRefreshController(onRefresh?: () => void): {
  getVersion: () => number;
  refresh: () => void;
} {
  let version = 0;
  return {
    getVersion: () => version,
    refresh: () => {
      version += 1;
      onRefresh?.();
    },
  };
}
