// Routine tab: the rolled week grid, with a Tasks button that opens the task
// popup. The standalone Tasks route was removed once that popup existed.
//
// `ProfileGate` opens a new account on the age + chronotype setup first: the
// preset writes the sleep, peak and available-hours windows the generator and
// validator read, so the first routine is drafted around a real rhythm.

"use client";

import { useState } from "react";
import ProfileGate from "../../components/routine/ProfileGate.tsx";
import WeekGrid from "../../components/routine/WeekGrid.tsx";
import TasksModal from "../../components/tasks/TasksModal.tsx";

export default function RoutinePage(): React.ReactElement {
  const [tasksOpen, setTasksOpen] = useState(false);
  const [tasksWeekStart, setTasksWeekStart] = useState<string | undefined>(undefined);

  // The topbar already names the screen; a second heading would repeat it.
  // `board-view` lets the planner fill the remaining shell height and scroll
  // its own canvas under sticky day headers.
  return (
    <div className="view board-view">
      <ProfileGate>
        <WeekGrid
          onOpenTasks={(weekStart) => {
            setTasksWeekStart(weekStart);
            setTasksOpen(true);
          }}
        />
      </ProfileGate>
      {tasksOpen ? (
        <TasksModal
          weekStart={tasksWeekStart}
          onClose={() => setTasksOpen(false)}
        />
      ) : null}
    </div>
  );
}
