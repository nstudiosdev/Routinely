// Routine review screen: the week grid under the refresh bus.
// The single RefreshProvider lives in `app/layout.tsx` (Task 6) so the chat
// pane's `refresh()` after `changes` refetches this grid.

"use client";

import WeekGrid from "../../components/routine/WeekGrid.tsx";

export default function RoutinePage(): React.ReactElement {
  // The topbar already names the screen; a second heading would repeat it.
  return (
    <div className="view">
      <WeekGrid />
    </div>
  );
}
