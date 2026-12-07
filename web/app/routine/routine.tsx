// Routine review screen: the week grid under the refresh bus.
// The single RefreshProvider lives in `app/layout.tsx` (Task 6) so the chat
// pane's `refresh()` after `changes` refetches this grid.

"use client";

import WeekGrid from "../../components/routine/WeekGrid.tsx";

export default function RoutinePage(): React.ReactElement {
  return (
    <div className="view">
      <div className="page-head">
        <h2>Routine review</h2>
      </div>
      <WeekGrid />
    </div>
  );
}
