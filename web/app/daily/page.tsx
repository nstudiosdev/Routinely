// Daily screen: AI-set milestones for the selected day (mockup `#view-daily`:
// `.day-head` date + sub + `.day-prog` progress, `.ms` rows with `.tick`,
// verbatim provenance, `.ms-docs` chips and the `.clip` proof affordance).
//
// DayNav always sends an explicit UTC `YYYY-MM-DD`; generation is today-only
// (spec §3.4) — other days render "No milestones" with no CTA. The per-user
// session guard lives in `GenerationGuard.ts`.
"use client";

import { useState } from "react";
import { useAuth } from "../../lib/auth-provider.tsx";
import { todayISO } from "../../components/daily/GenerationGuard.ts";
import DayNav from "../../components/daily/DayNav.tsx";
import MilestoneList from "../../components/daily/MilestoneList.tsx";

export default function DailyPage(): React.ReactElement {
  const { profile } = useAuth();
  const [dayISO, setDayISO] = useState<string>(() => todayISO());
  const today = todayISO();
  const userId = profile?.email ?? "anonymous";

  return (
    <div className="view" id="view-daily">
      <div className="day-head">
        <div>
          <div className="day-date">
            {dayISO === today ? "Today" : dayISO} · <span>{dayISO}</span>
          </div>
          <div className="day-sub">
            Milestones the assistant derived from your tasks, PDFs and routine.
          </div>
        </div>
        <DayNav dayISO={dayISO} todayISO={today} onChange={setDayISO} />
      </div>
      <MilestoneList
        key={`${userId}:${dayISO}`}
        dayISO={dayISO}
        userId={userId}
      />
    </div>
  );
}
