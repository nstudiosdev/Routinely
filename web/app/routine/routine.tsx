// Routine review screen: the week grid under the refresh bus.
// The single RefreshProvider lives in `app/layout.tsx` (Task 6) so the chat
// pane's `refresh()` after `changes` refetches this grid.
//
// `ProfileGate` opens a new account on the age + chronotype setup first: the
// preset writes the sleep, peak and available-hours windows the generator and
// validator read, so the first routine is drafted around a real rhythm.

"use client";

import ProfileGate from "../../components/routine/ProfileGate.tsx";
import WeekGrid from "../../components/routine/WeekGrid.tsx";

export default function RoutinePage(): React.ReactElement {
  // The topbar already names the screen; a second heading would repeat it.
  return (
    <div className="view">
      <ProfileGate>
        <WeekGrid />
      </ProfileGate>
    </div>
  );
}
