// One week-grid day: hour cells plus its off-time bands.
//
// Blocks are rendered once at the WeekGrid level (not per day) so a block that
// changes day stays the SAME DOM element and can animate between columns.
// This column is a fragment: the dayname header, 24 hour cells, and the
// absolutely-… grid-placed off-time bands for that day.

import { DAY_END, DAY_LABELS, DAY_START, formatDurationCompact } from "../../lib/slots.ts";
import { blockPlacement } from "./RoutineBlock.tsx";

export const HOURS = Array.from({ length: 24 }, (_, index) => index);

/** One immovable off-time band drawn behind the day's blocks. */
export interface OfftimeBand {
  id: string;
  title: string;
  start: number;
  end: number;
}

export interface DayColumnProps {
  day: number;
  displayIndex: number;
  /** Immovable off-time bands active on this day, in minutes. */
  bands?: OfftimeBand[];
  /** The preset's schedulable window; hours outside it are shaded. */
  windowStart?: number;
  windowEnd?: number;
  /** True only for the actual today inside the current calendar week. */
  isToday?: boolean;
}

function bandTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export default function DayColumn({
  day,
  displayIndex,
  bands = [],
  windowStart = DAY_START,
  windowEnd = DAY_END,
  isToday = false,
}: DayColumnProps): React.ReactElement {
  const today = isToday ? " today" : "";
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
            className={`offband${band.end - band.start <= 45 ? " short" : ""}`}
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
    </>
  );
}

function Header({
  day,
  displayIndex,
  freeMinutes,
  busyRatio,
  dateNumber,
  isToday,
}: {
  day: number;
  displayIndex: number;
  freeMinutes: number;
  busyRatio: number;
  dateNumber: number;
  isToday: boolean;
}): React.ReactElement {
  const free = `${formatDurationCompact(freeMinutes)} free`;
  return (
    <div
      className={`dayname${isToday ? " today" : ""}`}
      style={{ gridColumn: displayIndex + 2 }}
      aria-current={isToday ? "date" : undefined}
    >
      <div className="day-date-row">
        <span className="date">{dateNumber}</span>
        <span className="d">
          {isToday ? "Today" : DAY_LABELS[day]?.slice(0, 3) ?? ""}
        </span>
      </div>
      <span className="free">{freeMinutes > 0 ? free : "full"}</span>
      <span className="load" aria-hidden="true">
        <i style={{ width: `${busyRatio}%` }} />
      </span>
    </div>
  );
}

DayColumn.Header = Header;
