"use client";
// Activities tab: everything ticked off, newest first, with distance, pace and time for logged runs.
import Link from "next/link";
import { useState } from "react";
import { PinnedTabs } from "@/components/PinnedTabs";
import { Segmented, SessionGraph, Stat, TYPE } from "@/components/ui";
import { formatDay, todayNZ } from "@/lib/dates";
import { clock, pace, runKm } from "@/lib/format";
import { gymLine } from "@/lib/gym";
import { GREY, INK, SUBTLE, headline, isQuality, shoeOf, title } from "@/lib/session";
import { useStore } from "@/lib/store";
import type { Activity, GymSession, PlannedSession } from "@/lib/types";
import { byDayOrder } from "@/lib/week";

type Filter = "all" | "runs" | "gym";

export default function Activities() {
  const { sessions, gyms, activities } = useStore();
  const [filter, setFilter] = useState<Filter>("all");
  const today = todayNZ();

  const runs = sessions.filter((s) => s.status === "done");
  const gymDone = gyms.filter((g) => g.done);
  const items = [
    ...(filter !== "gym" ? runs.map((s) => ({ date: s.date, run: s as PlannedSession, gym: null as GymSession | null })) : []),
    ...(filter !== "runs" ? gymDone.map((g) => ({ date: g.date, run: null as PlannedSession | null, gym: g as GymSession })) : []),
  ].sort((a, b) => b.date.localeCompare(a.date) || (a.gym ? -1 : 1));

  const nothingYet = runs.length + gymDone.length === 0;
  const firstUp = sessions.filter((s) => s.date >= today && s.status !== "done").sort(byDayOrder)[0];

  if (nothingYet) {
    return (
      <main className="screen" style={{ background: SUBTLE }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 8, padding: 24 }}>
          <h1 style={{ margin: 0, ...TYPE.h24 }}>Nothing here yet</h1>
          <span style={{ ...TYPE.body, color: GREY }}>Tick off your first workout and it’ll show up here, with your distance, pace and how it went.</span>
          {firstUp && (
            <span style={{ ...TYPE.small, marginTop: 8 }}>
              First up:{" "}
              <span style={{ fontWeight: 500 }}>
                {title(firstUp)}, {formatDay(firstUp.date)}
              </span>
            </span>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="screen" style={{ background: SUBTLE }}>
      <PinnedTabs background={SUBTLE}>
        <Segmented
          onGrey
          options={[
            { value: "all", label: "All" },
            { value: "runs", label: "Runs" },
            { value: "gym", label: "Gym" },
          ]}
          value={filter}
          onChange={(f) => {
            if (f === filter) return;
            setFilter(f);
            window.scrollTo(0, 0); // a different list, so start at its newest
          }}
        />
      </PinnedTabs>
      <ol style={{ listStyle: "none", margin: 0, padding: "8px 24px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
        {items.map((it) => (it.gym ? <GymCard key={it.gym.id} gym={it.gym} /> : <RunCard key={it.run!.id} run={it.run!} activity={activities.find((a) => a.planned_session_id === it.run!.id) ?? null} />))}
      </ol>
      {items.length === 0 && (
        <p style={{ ...TYPE.body, color: GREY, margin: "-24px 24px 0" }}>{filter === "gym" ? "No gym sessions ticked off yet." : "No runs ticked off yet."}</p>
      )}
    </main>
  );
}

const card: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 16, padding: 20, borderRadius: 8, background: "#FFFFFF", color: INK };

function CardTop({ label, date, name, line }: { label: string; date: string; name: string; line?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, ...TYPE.small, color: GREY }}>
        <span>{label}</span>
        <span>{formatDay(date)}</span>
      </div>
      <span style={{ ...TYPE.h20, overflowWrap: "anywhere" }}>{name}</span>
      {line && <span style={{ ...TYPE.small, color: GREY }}>{line}</span>}
    </div>
  );
}

/** Above the name: "2×8min · Evo SL", "Superblast", or "Run · Superblast" for a run she added. */
function runLabel(s: PlannedSession): string {
  const h = headline(s);
  const kind = s.source === "manual" ? "Run" : isQuality(s) ? `${h.big}${h.unit}` : "";
  return [kind, shoeOf(s).short].filter(Boolean).join(" · ");
}

function RunCard({ run, activity }: { run: PlannedSession; activity: Activity | null }) {
  return (
    <li>
      <Link href={`/session/${run.id}`} className="press" style={card}>
        <CardTop label={runLabel(run)} date={run.date} name={title(run)} />
        {activity && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
            <Stat small value={activity.distance_km ? `${runKm(activity.distance_km)}km` : "—"} label="Distance" />
            <Stat small value={activity.avg_pace_s_per_km ? `${pace(activity.avg_pace_s_per_km)}/km` : "—"} label="Avg pace" />
            <Stat small value={activity.time_s ? clock(activity.time_s) : "—"} label="Time" />
          </div>
        )}
        <SessionGraph session={run} mini />
      </Link>
    </li>
  );
}

function GymCard({ gym }: { gym: GymSession }) {
  return (
    <li>
      <div style={card}>
        <CardTop label={gym.is_class ? "Gym class" : "Gym"} date={gym.date} name={gym.name} line={gymLine(gym)} />
      </div>
    </li>
  );
}
