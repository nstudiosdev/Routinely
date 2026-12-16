// Daily screen: one day at a time. The header names the day and moves
// between days; the milestone panel below holds the assistant's list, its
// progress, and the empty/error/loading states.
//
// DayNav always sends an explicit UTC `YYYY-MM-DD`; generation is today-only
// (spec §3.4) — other days render an empty state with no generate call. The
// per-user session guard lives in `GenerationGuard.ts`.

"use client";

import { useState } from "react";
import { useAuth } from "../../lib/auth-provider.tsx";
import { todayISO } from "../../components/daily/GenerationGuard.ts";
import DayNav from "../../components/daily/DayNav.tsx";
import MilestoneList from "../../components/daily/MilestoneList.tsx";

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Human parts of a `YYYY-MM-DD` day, resolved in UTC like the API. */
export function dayLabel(dayISO: string): {
  weekday: string;
  date: string;
  year: string;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayISO);
  if (match === null) return { weekday: "", date: dayISO, year: "" };
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12),
  );
  return {
    weekday: WEEKDAYS[date.getUTCDay()],
    date: `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`,
    year: match[1],
  };
}

export default function DailyPage(): React.ReactElement {
  const { profile } = useAuth();
  const [dayISO, setDayISO] = useState<string>(() => todayISO());
  const today = todayISO();
  const userId = profile?.email ?? "anonymous";
  const label = dayLabel(dayISO);
  const isToday = dayISO === today;

  return (
    <div className="view daily-view" id="view-daily">
      <header className="daily-head">
        <div className="daily-heading">
          <h2 className="daily-title">{isToday ? "Today" : label.weekday}</h2>
          <p className="daily-date">
            {isToday ? `${label.weekday}, ${label.date}` : label.date}
            <span>{label.year}</span>
          </p>
        </div>
        <DayNav dayISO={dayISO} todayISO={today} onChange={setDayISO} />
      </header>
      <MilestoneList
        key={`${userId}:${dayISO}`}
        dayISO={dayISO}
        userId={userId}
      />
    </div>
  );
}
