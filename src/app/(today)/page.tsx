"use client";
// Home: today's workout big, or what's done and what's up next, then this week as a list.
// Workouts are ticked off on their own page, so everything here opens one.
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { GymSummary, gymKindLabel } from "@/components/GymParts";
import { DONE_FADE, DoneMark, HeroName, HeroNumber, PlusMinusIcon, RowText, Section, SessionGraph, Stat, TYPE, Tile, TitleBlock, WorkoutRow } from "@/components/ui";
import { dayName, todayNZ, upNextDay } from "@/lib/dates";
import { clock, km as formatKm, pace, runKm } from "@/lib/format";
import { gymLine } from "@/lib/gym";
import { weekOf } from "@/lib/plan";
import { DIVIDER, GREY, INK, cells, gymTileOf, headline, minutes, tileOf, title, type TileName } from "@/lib/session";
import { useStore } from "@/lib/store";
import type { Activity, GymSession, PlannedSession } from "@/lib/types";
import { byDayOrder, daysOfWeek, weekCounts, weekKm } from "@/lib/week";

export default function Home() {
  const { sessions, gyms, activities } = useStore();
  const today = todayNZ();
  const week = weekOf(today);

  const todayRuns = sessions.filter((s) => s.date === today).sort(byDayOrder);
  const todayGyms = gyms.filter((g) => g.date === today);
  const heroRun = todayRuns.find((s) => s.status !== "done");
  const doneRuns = todayRuns.filter((s) => s.status === "done");
  const nextRun = sessions.filter((s) => s.date > today && s.status !== "done").sort(byDayOrder)[0];
  // A done gym session moves up beside the tick, like a done run. While today's run is still to do it stays under it, faded.
  const openGyms = todayGyms.filter((g) => !g.done);
  const doneGyms = heroRun ? [] : todayGyms.filter((g) => g.done);
  const anyDone = doneRuns.length > 0 || doneGyms.length > 0;
  const gymHero = todayRuns.length ? null : (openGyms[0] ?? null);
  // What's next once today is done: a gym session if it comes before the next run (a run wins on the same day).
  const nextGym = gyms.filter((g) => g.date > today && !g.done).sort((a, b) => a.date.localeCompare(b.date))[0];
  const nextIsGym = nextGym && (!nextRun || nextGym.date < nextRun.date) ? nextGym : null;

  // The week's "Next up" goes on the next workout, gym included, but only when nothing today still needs doing.
  const todayOpen = Boolean(heroRun || openGyms.length);
  // Under what's done today, or with today's run: any gym session that isn't the big one.
  const also = heroRun ? todayGyms : gymHero ? openGyms.slice(1) : openGyms;
  const alsoRows = also.length > 0 && (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 40 }}>
      {also.map((g) => (
        <AlsoToday key={g.id} gym={g} />
      ))}
    </div>
  );
  const showNext = !heroRun && !gymHero;
  const nothingLeft = showNext && !nextRun && !nextIsGym && !anyDone;
  const counts = weekCounts(week, sessions, gyms);

  // The parts of the screen, top to bottom, so only the first goes without a band above it.
  const parts: { key: string; label: string; body: ReactNode }[] = [];
  if (anyDone || (showNext && also.length > 0)) {
    parts.push({
      key: "done",
      label: "Done today",
      body: (
        <>
          {anyDone && <Complete runs={doneRuns} gyms={doneGyms} activities={activities} />}
          {!heroRun && !gymHero && alsoRows}
        </>
      ),
    });
  }
  if (heroRun) parts.push({ key: "today", label: "Today’s session", body: <RunHero session={heroRun} extra={alsoRows} /> });
  else if (gymHero) parts.push({ key: "today", label: "Today’s session", body: <GymHero gym={gymHero} extra={alsoRows} /> });
  else if (nextIsGym) parts.push({ key: "next", label: "Next session", body: <GymHero gym={nextIsGym} day={upNextDay(nextIsGym.date, today)} /> });
  else if (nextRun) parts.push({ key: "next", label: "Next session", body: <RunHero session={nextRun} day={upNextDay(nextRun.date, today)} /> });
  if (nothingLeft) parts.push({ key: "over", label: "Today", body: <TitleBlock over="Today">That’s the plan done!</TitleBlock> });

  return (
    <main className="screen">
      {parts.map((p, i) => (
        <Section key={p.key} label={p.label} first={i === 0} style={p.key === "done" ? { paddingTop: 24, paddingBottom: also.length && showNext ? 32 : 24 } : { paddingTop: 32 }}>
          {p.body}
        </Section>
      ))}
      <Section label="This week">
        <h2 style={{ margin: 0, ...TYPE.h20 }}>This week</h2>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, ...TYPE.small, color: GREY, marginTop: 12 }}>
          <span>
            {counts.done < counts.total ? `Workouts remaining: ${counts.total - counts.done}` : `Workouts done: ${counts.done}`} of {counts.total}
          </span>
          <span>{formatKm(weekKm(week, activities))}km</span>
        </div>
        <WeekList week={week} today={today} showNext={!todayOpen} />
      </Section>
    </main>
  );
}

/** Today's run, or (with a day) the next one coming up. */
function RunHero({ session, day, extra }: { session: PlannedSession; day?: string; extra?: ReactNode }) {
  const h = headline(session);
  const c = cells(session);
  return (
    <>
      <Link href={`/session/${session.id}`} className="press" style={{ display: "block" }}>
        <TitleBlock over={day ? `Up next: ${day}` : "Today"}>
          {title(session)}
          {session.source === "manual" && " · Manual"}
        </TitleBlock>
        <HeroNumber value={h.big} unit={h.unit} />
        <div style={{ display: "grid", gridTemplateColumns: c.columns, justifyContent: "start", columnGap: 16, margin: "28px 0 40px" }}>
          {c.cells.map((cell, i) => (
            <Stat key={i} value={`${cell.value}${cell.unit}`} label={cell.label} />
          ))}
        </div>
        <SessionGraph session={session} />
      </Link>
      {extra}
    </>
  );
}

/** Today's gym session, or (with a day) the next one coming up. */
function GymHero({ gym, day, extra }: { gym: GymSession; day?: string; extra?: ReactNode }) {
  return (
    <>
      <Link href={`/gym/${gym.id}`} className="press" style={{ display: "block" }}>
        <TitleBlock over={day ? `Up next: ${day}` : "Today"}>{day ? (gym.is_class ? "Gym class" : "Gym") : `Gym · ${gymKindLabel(gym)}`}</TitleBlock>
        <HeroName>{gym.name}</HeroName>
        <GymSummary gym={gym} />
      </Link>
      {extra}
    </>
  );
}

function AlsoToday({ gym }: { gym: GymSession }) {
  return (
    <Link href={`/gym/${gym.id}`} className="press" aria-label={`Also today, ${gym.name}${gym.done ? ", done" : ""}`} style={{ display: "flex", alignItems: "center", gap: 16, opacity: gym.done ? DONE_FADE : 1 }}>
      <Tile name={gymTileOf(gym.name)} />
      <RowText over="Also today" title={gym.name} sub={gym.is_class ? gymLine(gym) || "Gym" : "Gym"} />
    </Link>
  );
}

/** What's done today, small, at the top of Home: one tick, then each workout beside it. The race keeps its numbers. */
function Complete({ runs, gyms, activities }: { runs: PlannedSession[]; gyms: GymSession[]; activities: Activity[] }) {
  const raceRun = runs.find((s) => s.slot === "race");
  const race = raceRun ? activities.find((x) => x.planned_session_id === raceRun.id) : null;
  const items = [
    ...runs.map((s) => {
      const h = headline(s);
      return { id: s.id, href: `/session/${s.id}`, name: title(s), detail: `${h.big}${h.unit}` };
    }),
    ...gyms.map((g) => ({ id: g.id, href: `/gym/${g.id}`, name: g.name, detail: "Gym" })),
  ];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <span style={{ ...TYPE.bodyMedium, color: GREY }}>Today</span>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
        <span style={{ height: 24, display: "flex", alignItems: "center" }}>
          <DoneMark />
        </span>
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexWrap: "wrap", columnGap: 8 }}>
          {items.map((it, i) => (
            <span key={it.id} style={{ display: "flex", alignItems: "center", gap: 8, maxWidth: "100%" }}>
              <Link href={it.href} aria-label={`${it.name}, complete`} className="press" style={{ ...TYPE.bodyMedium, letterSpacing: "-0.3px", minWidth: 0, overflowWrap: "anywhere" }}>
                {it.name} <span style={{ color: GREY }}>{it.detail}</span>
              </Link>
              {i < items.length - 1 && <span aria-hidden="true" style={{ width: 4, height: 4, borderRadius: 2, flexShrink: 0, background: GREY }} />}
            </span>
          ))}
        </div>
      </div>
      {race?.distance_km && race.time_s && race.avg_pace_s_per_km && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", marginTop: 28 }}>
          <Stat value={`${runKm(race.distance_km)}km`} label="Distance" />
          <Stat value={clock(race.time_s)} label="Time" />
          <Stat value={pace(race.avg_pace_s_per_km)} label="Avg pace" />
        </div>
      )}
    </div>
  );
}

/** Whether "Done (2)" is open. Kept while the app is, so coming back from a workout finds it as it was. */
let doneOpen = false;

/** This week, one row per workout, with the done ones tucked into "Done (2)" under the rest. A day with a run and a gym session gets two, run first, both with the day. */
function WeekList({ week, today, showNext }: { week: number; today: string; showNext: boolean }) {
  const { sessions, gyms } = useStore();
  const [open, setOpen] = useState(doneOpen);
  const rows: { key: string; date: string; title: string; sub: string; done: boolean; tile: TileName; href: string }[] = [];
  for (const d of daysOfWeek(week, sessions, gyms)) {
    d.runs.forEach((s) => rows.push({ key: s.id, date: d.date, title: title(s), sub: s.slot === "race" ? "5K" : `${minutes(s)}min`, done: s.status === "done", tile: tileOf(s), href: `/session/${s.id}` }));
    d.gyms.forEach((g) => rows.push({ key: g.id, date: d.date, title: g.name, sub: "Gym", done: g.done, tile: gymTileOf(g.name), href: `/gym/${g.id}` }));
  }

  // The next workout after today that isn't done, run or gym.
  const nextKey = showNext ? rows.find((t) => t.date > today && !t.done)?.key : undefined;

  if (!rows.length) return <p style={{ ...TYPE.small, color: GREY, margin: "24px 0 0" }}>Nothing planned this week.</p>;

  const todo = rows.filter((t) => !t.done);
  const done = rows.filter((t) => t.done);
  const doneRows = done.map((t) => (
    <WorkoutRow key={t.key} href={t.href} className="press" tile={t.tile} over={t.date === today ? "Today" : dayName(t.date)} strong={t.date === today} title={t.title} sub={t.sub} done fade={false} after={<DoneMark size={24} />} />
  ));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 24, color: INK }}>
      {todo.map((t, i) => {
        const isToday = t.date === today;
        const next = t.key === nextKey;
        return (
          <WorkoutRow
            key={t.key}
            href={t.href}
            className="strip press"
            tile={t.tile}
            over={isToday ? "Today" : `${dayName(t.date)}${next ? " · Next up" : ""}`}
            strong={isToday || next}
            title={t.title}
            sub={t.sub}
            done={false}
            style={{ animationDelay: `${(0.1 + i * 0.05).toFixed(2)}s` }}
          />
        );
      })}
      {/* With the whole week done there's nothing to tuck them under, so they're all out in the open. */}
      {!todo.length && doneRows}
      {todo.length > 0 && done.length > 0 && (
        <div style={{ marginTop: 8, borderTop: `1px solid ${DIVIDER}`, borderBottom: `1px solid ${DIVIDER}` }}>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="week-done"
            onClick={() => {
              doneOpen = !open;
              setOpen(!open);
            }}
            style={{ ...TYPE.bodyMedium, width: "100%", padding: "24px 0", border: 0, background: "transparent", color: INK, display: "flex", alignItems: "center", justifyContent: "space-between", textAlign: "left" }}
          >
            Done ({done.length})
            <PlusMinusIcon open={open} />
          </button>
          <div id="week-done" className={open ? "unfold open" : "unfold"} inert={!open}>
            <div>
              <div style={{ display: "flex", flexDirection: "column", gap: 16, paddingBottom: 32 }}>
                {doneRows}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
