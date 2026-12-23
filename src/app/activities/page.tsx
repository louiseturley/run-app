"use client";
// Activities tab: everything ticked off, newest first, with distance, pace and time for logged runs.
import Link from "next/link";
import { useState } from "react";
import { PinnedTabs } from "@/components/PinnedTabs";
import { BigNumber, HeaderSpace, Numbers, Segmented, SessionScale } from "@/components/ui";
import { formatDay, todayNZ } from "@/lib/dates";
import { clock, pace, runKm } from "@/lib/format";
import { gymLine } from "@/lib/gym";
import { GREY, INK, headline, isQuality, shoeOf, title, CARD_BG } from "@/lib/session";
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
      <main className="screen">
        <HeaderSpace />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 10, paddingBottom: 80 }}>
          <span style={{ fontSize: 30, lineHeight: 1.1, fontWeight: "var(--display-weight)", letterSpacing: "-0.04em" }}>Nothing here yet</span>
          <span style={{ fontSize: 15, lineHeight: 1.45, color: GREY }}>
            Tick off your first workout and it’ll show up here, with your distance, pace and how it went.
          </span>
          {firstUp && (
            <span style={{ fontSize: 14, marginTop: 10 }}>
              First up:{" "}
              <span style={{ fontWeight: 600 }}>
                {title(firstUp)}, {formatDay(firstUp.date)}
              </span>
            </span>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="screen">
      <PinnedTabs>
        <Segmented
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
      <ol style={{ listStyle: "none", margin: "2px 0 0", padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
        {items.map((it) => (it.gym ? <GymCard key={it.gym.id} gym={it.gym} /> : <RunCard key={it.run!.id} run={it.run!} activity={activities.find((a) => a.planned_session_id === it.run!.id) ?? null} />))}
      </ol>
      {items.length === 0 && (
        <p style={{ fontSize: 15, color: GREY, marginTop: 24 }}>{filter === "gym" ? "No gym sessions ticked off yet." : "No runs ticked off yet."}</p>
      )}
    </main>
  );
}

const card: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  padding: 18,
  borderRadius: 22,
  background: CARD_BG,
  color: INK,
};

function CardTop({ label, date }: { label: string; date: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, color: GREY }}>
      <span>{label}</span>
      <span>{formatDay(date)}</span>
    </div>
  );
}

function kindLabel(s: PlannedSession): string {
  if (s.source === "manual") return "Run";
  const t = title(s);
  return t === "Easy + strides" ? "Easy" : t;
}

function RunCard({ run, activity }: { run: PlannedSession; activity: Activity | null }) {
  const h = headline(run);
  const stats = activity
    ? [
        { value: activity.distance_km ? runKm(activity.distance_km) : "—", unit: activity.distance_km ? "km" : "", label: "Distance" },
        { value: activity.avg_pace_s_per_km ? pace(activity.avg_pace_s_per_km) : "—", unit: activity.avg_pace_s_per_km ? "/km" : "", label: "Avg pace" },
        { value: activity.time_s ? clock(activity.time_s) : "—", unit: "", label: "Time" },
      ]
    : null;
  return (
    <li>
      <Link href={`/session/${run.id}`} className="press" style={card}>
        <CardTop label={`${kindLabel(run)} · ${shoeOf(run).short}`} date={run.date} />
        <span style={{ fontSize: 26, lineHeight: 1.05, fontWeight: "var(--display-weight)", letterSpacing: "-0.04em", marginTop: 10 }}>
          {isQuality(run) ? <Numbers>{`${h.big}${h.unit}`}</Numbers> : title(run)}
        </span>
        {stats && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginTop: 16 }}>
            {stats.map((c) => (
              <div key={c.label} style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                <BigNumber value={c.value} unit={c.unit} size={22} spacing="-0.04em" unitSize={12} unitGap={1} />
                <span style={{ fontSize: 12, color: GREY }}>{c.label}</span>
              </div>
            ))}
          </div>
        )}
        <SessionScale session={run} marginTop={16} animate={false} />
      </Link>
    </li>
  );
}

function GymCard({ gym }: { gym: GymSession }) {
  const line = gymLine(gym);
  return (
    <li>
      <div style={card}>
        <CardTop label="Gym" date={gym.date} />
        <span style={{ fontSize: 22, lineHeight: 1.05, fontWeight: "var(--display-weight)", letterSpacing: "-0.04em", marginTop: 10 }}>{gym.name}</span>
        {line && <span style={{ fontSize: 13, color: GREY, marginTop: 8 }}>{line}</span>}
      </div>
    </li>
  );
}
