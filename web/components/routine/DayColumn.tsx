// One week-grid day: hour cells plus its blocks.
//
// The grid itself is flat CSS grid (mockup convention: `grid-column`,
// `grid-row / span`, margin-top/height for 15-minute resolution), so a column
// is a fragment — the dayname header, 17 hour cells, and the absolutely-…
// grid-placed blocks for that day.

import type { RoutineBlock as RoutineBlockModel } from "../../lib/api-routine.ts";
import { DAY_LABELS } from "../../lib/slots.ts";
import RoutineBlock, { type BlockCallbacks } from "./RoutineBlock.tsx";
import type { GridMetrics } from "./WeekGrid.tsx";

export const HOURS = Array.from({ length: 17 }, (_, index) => 7 + index);

function todayNumber(): number {
  return new Date().getDay();
}

export interface DayColumnProps extends BlockCallbacks {
  day: number;
  displayIndex: number;
  blocks: RoutineBlockModel[];
  draft: boolean;
  metrics: GridMetrics;
  columnDay: (displayIndex: number) => number;
}

export default function DayColumn({
  day,
  displayIndex,
  blocks,
  draft,
  metrics,
  columnDay,
  onMove,
  onResize,
}: DayColumnProps): React.ReactElement {
  const today = todayNumber() === day ? " today" : "";
  return (
    <>
      {HOURS.map((hour) => (
        <div
          key={hour}
          data-day-col={day}
          className={`cell${today}`}
          style={{ gridColumn: displayIndex + 2, gridRow: hour - 7 + 2 }}
        />
      ))}
      {blocks.map((block) => (
        <RoutineBlock
          key={block.id}
          block={block}
          displayIndex={displayIndex}
          occupants={blocks
            .filter((other) => other.id !== block.id)
            .map((other) => ({ start: other.start, end: other.end }))}
          draft={draft}
          metrics={metrics}
          columnDay={columnDay}
          onMove={onMove}
          onResize={onResize}
        />
      ))}
    </>
  );
}

function Header({ day, displayIndex }: { day: number; displayIndex: number }): React.ReactElement {
  return (
    <div className="dayname" style={{ gridColumn: displayIndex + 2 }}>
      {DAY_LABELS[day]?.slice(0, 3) ?? ""}
    </div>
  );
}

DayColumn.Header = Header;
