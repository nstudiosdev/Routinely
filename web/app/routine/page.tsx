// Routine review screen: the week grid under the refresh bus.
// Task 6 mounts its chat pane alongside and calls `refresh()` after `changes`.

"use client";

import { RefreshProvider } from "../../components/routine/RefreshProvider.tsx";
import WeekGrid from "../../components/routine/WeekGrid.tsx";

export default function RoutinePage(): React.ReactElement {
  return (
    <RefreshProvider>
      <div className="view">
        <div className="page-head">
          <h2>Routine review</h2>
        </div>
        <WeekGrid />
      </div>
    </RefreshProvider>
  );
}
