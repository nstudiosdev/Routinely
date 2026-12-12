// One week-grid day: hour cells plus its blocks.
//
// The grid itself is flat CSS grid (mockup convention: `grid-column`,
// `grid-row / span`, margin-top/height for 15-minute resolution), so a column
// is a fragment — the dayname header, 17 hour cells, and the absolutely-…
// grid-placed blocks for that day.

import type { RoutineBlock as RoutineBlockModel } from "../../lib/api-routine.ts";
import {
  DAY_END,
  DAY_LABELS,
  DAY_START,
  formatDurationCompact,
} from "../../lib/slots.ts";
import RoutineBlock, { blockPlacement, type BlockCallbacks } from "./RoutineBlock.tsx";
import type { GridMetrics } from "./WeekGrid.tsx";

export const HOURS = Array.from({ length: 24 }, (_, index) => index);

/** One immovable off-time band drawn behind the day's blocks. */
export interface OfftimeBand {
  id: string;
  title: string;
  start: number;
  end: number;
}

function todayNumber(): number {
  return new Date().getDay();
}

export interface DayColumnProps extends BlockCallbacks {
  day: number;
  displayIndex: number;
  blocks: RoutineBlockModel[];
  /** Task lookup for block labels/types (title + obligation/hobby). */
  taskFor?: (taskId: string) => { title: string; type: "obligation" | "hobby" } | undefined;
  /** Immovable off-time bands active on this day, in minutes. */
  bands?: OfftimeBand[];
  /** The preset's schedulable window; hours outside it are shaded. */
  windowStart?: number;
  windowEnd?: number;
  draft: boolean;
  metrics: GridMetrics;
  columnDay: (displayIndex: number) => number;
}

function bandTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export default function DayColumn({
  day,
  displayIndex,
  blocks,
  taskFor,
  bands = [],
  windowStart = DAY_START,
  windowEnd = DAY_END,
  draft,
  metrics,
  columnDay,
  onMove,
  onResize,
  onSelect,
}: DayColumnProps): React.ReactElement {
  const today = todayNumber() === day ? " today" : "";
  return (
    <>
      {HOURS.map((hour) => {
        const start = hour * 60;
        const off = start + 60 <= windowStart || start >= windowEnd;
        return (
          <div
            key={hour}
            data-day-col={day}
            className={`cell${today}${off ? " off" : ""}`}
            style={{ gridColumn: displayIndex + 2, gridRow: hour + 2 }}
          />
        );
      })}
      {bands.map((band) => {
        const placement = blockPlacement(displayIndex, band.start, band.end);
        return (
          <div
            key={`band-${band.id}`}
            className="offband"
            data-band-id={band.id}
            style={{
              gridColumn: placement.gridColumn,
              gridRow: placement.gridRow,
              marginTop: placement.marginTop,
              height: placement.height,
            }}
            title={`${band.title} ${bandTime(band.start)}–${bandTime(band.end)}`}
          >
            {band.title}
            <span className="t">
              {bandTime(band.start)}–{bandTime(band.end)}
            </span>
          </div>
        );
      })}
      {blocks.map((block) => (
        <RoutineBlock
          key={block.id}
          block={block}
          task={block.taskId === null ? undefined : taskFor?.(block.taskId)}
          displayIndex={displayIndex}
          occupants={blocks
            .filter((other) => other.id !== block.id)
            .map((other) => ({ start: other.start, end: other.end }))}
          draft={draft}
          windowStart={windowStart}
          windowEnd={windowEnd}
          metrics={metrics}
          columnDay={columnDay}
          onMove={onMove}
          onResize={onResize}
          onSelect={onSelect}
        />
      ))}
    </>
  );
}

function Header({
  day,
  displayIndex,
  freeMinutes,
  busyRatio,
  isToday,
}: {
  day: number;
  displayIndex: number;
  freeMinutes: number;
  busyRatio: number;
  isToday: boolean;
}): React.ReactElement {
  const free = `${formatDurationCompact(freeMinutes)} free`;
  return (
    <div
      className={`dayname${isToday ? " today" : ""}`}
      style={{ gridColumn: displayIndex + 2 }}
    >
      <span className="d">{DAY_LABELS[day]?.slice(0, 3) ?? ""}</span>
      <span className="free">{freeMinutes > 0 ? free : "full"}</span>
      <span className="load" aria-hidden="true">
        <i style={{ width: `${busyRatio}%` }} />
      </span>
    </div>
  );
}

DayColumn.Header = Header;
