"use client";
// Home: today's workout big, or what's done and what's up next, then this week as a list.
// Workouts are ticked off on their own page, so everything here opens one.
import Link from "next/link";
import type { ReactNode } from "react";
import { GymSummary, gymKindLabel } from "@/components/GymParts";
import { DoneMark, HeroName, HeroNumber, RowText, Section, SessionGraph, Stat, TYPE, Tile, TitleBlock, WorkoutRow } from "@/components/ui";
import { dayName, todayNZ, upNextDay } from "@/lib/dates";
import { clock, km as formatKm, pace, runKm } from "@/lib/format";
import { gymLine } from "@/lib/gym";
import { howItWent } from "@/lib/howItWent";
import { weekOf } from "@/lib/plan";
import { GREY, INK, LOOKS, cells, gymTileOf, headline, lookOf, minutes, tileOf, title, type Look, type TileName } from "@/lib/session";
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
  // A done gym session moves up under "Complete", like a done run. While today's run is still to do it stays under it, half faded.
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
        <Section key={p.key} label={p.label} first={i === 0} style={{ paddingTop: 32, paddingBottom: p.key === "done" || p.key === "over" ? 32 : 48 }}>
          {p.body}
        </Section>
      ))}
      <Section label="This week">
        <h2 style={{ margin: 0, ...TYPE.h20 }}>This week</h2>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, ...TYPE.small, color: GREY, marginTop: 8 }}>
          <span>
            Workouts done: {counts.done} of {counts.total}
          </span>
          <span>{formatKm(weekKm(week, activities))}km</span>
        </div>
        <WeekList week={week} today={today} showNext={!todayOpen} />
      </Section>
    </main>
  );
}

/** "Saturday: Long run", the line under "Up next": the day in grey, the name in black. */
function NextLine({ day, children }: { day?: string; children: ReactNode }) {
  return (
    <>
      {day && <span style={{ color: GREY, fontWeight: 400 }}>{day} </span>}
      {children}
    </>
  );
}

/** Today's run, or (with a day) the next one coming up. */
function RunHero({ session, day, extra }: { session: PlannedSession; day?: string; extra?: ReactNode }) {
  const h = headline(session);
  const c = cells(session);
  return (
    <>
      <Link href={`/session/${session.id}`} className="press" style={{ display: "block" }}>
        <TitleBlock over={day ? "Up next" : "Today"}>
          <NextLine day={day}>
            {title(session)}
            {session.source === "manual" && " · Manual"}
          </NextLine>
        </TitleBlock>
        <HeroNumber value={h.big} unit={h.unit} />
        <div style={{ display: "grid", gridTemplateColumns: c.columns, justifyContent: "start", columnGap: 20, margin: "28px 0 40px" }}>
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
        <TitleBlock over={day ? "Up next" : "Today"}>
          <NextLine day={day}>{day ? (gym.is_class ? "Gym class" : "Gym") : `Gym · ${gymKindLabel(gym)}`}</NextLine>
        </TitleBlock>
        <HeroName>{gym.name}</HeroName>
        <GymSummary gym={gym} />
      </Link>
      {extra}
    </>
  );
}

function AlsoToday({ gym }: { gym: GymSession }) {
  return (
    <Link href={`/gym/${gym.id}`} className="press" aria-label={`Also today, ${gym.name}${gym.done ? ", done" : ""}`} style={{ display: "flex", alignItems: "center", gap: 16, opacity: gym.done ? 0.5 : 1 }}>
      <Tile name={gymTileOf(gym.name)} done={gym.done} />
      <RowText over="Also today" title={gym.name} sub={gym.is_class ? gymLine(gym) || "Gym" : "Gym"} />
    </Link>
  );
}

/** What's done today, small, at the top of Home. Several share one "Complete". */
function Complete({ runs, gyms, activities }: { runs: PlannedSession[]; gyms: GymSession[]; activities: Activity[] }) {
  const only = runs.length + gyms.length === 1;
  const run = runs[0];
  const activityOf = (s: PlannedSession) => activities.find((x) => x.planned_session_id === s.id) ?? null;
  // One workout gets its verdict beside "Complete" and the tick in its colour.
  const a = only && run ? activityOf(run) : null;
  const short = a && run ? (howItWent(run, a)?.short ?? "") : "";
  const look: Look = only && run ? lookOf(run) : LOOKS.gym;
  const raceRun = runs.find((s) => s.slot === "race");
  const race = raceRun ? activityOf(raceRun) : null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span style={{ display: "flex", alignItems: "center", gap: 8, ...TYPE.bodyMedium, color: GREY }}>
        <DoneMark look={look} />
        Complete{short && ` · ${short}`}
      </span>
      {runs.map((s) => {
        const h = headline(s);
        return <CompleteLine key={s.id} href={`/session/${s.id}`} name={title(s)} detail={`${h.big}${h.unit}`} />;
      })}
      {gyms.map((g) => (
        <CompleteLine key={g.id} href={`/gym/${g.id}`} name={g.name} detail="Gym" line={gymLine(g)} />
      ))}
      {race?.distance_km && race.time_s && race.avg_pace_s_per_km && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", marginTop: 24 }}>
          <Stat value={`${runKm(race.distance_km)}km`} label="Distance" />
          <Stat value={clock(race.time_s)} label="Time" />
          <Stat value={pace(race.avg_pace_s_per_km)} label="Avg pace" />
        </div>
      )}
    </div>
  );
}

function CompleteLine({ href, name, detail, line }: { href: string; name: string; detail: string; line?: string }) {
  return (
    <Link href={href} aria-label={`${name}, complete`} className="press" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span style={TYPE.h20}>
        {name} <span style={{ color: GREY, fontWeight: 400 }}>{detail}</span>
      </span>
      {line && <span style={{ ...TYPE.small, color: GREY }}>{line}</span>}
    </Link>
  );
}

/** This week, one row per run; a gym session on the same day rides along as "then Push at the gym", or "Push done" once ticked. */
function WeekList({ week, today, showNext }: { week: number; today: string; showNext: boolean }) {
  const { sessions, gyms } = useStore();
  const rows: { key: string; date: string; title: string; sub: string; done: boolean; tile: TileName; href: string }[] = [];
  for (const d of daysOfWeek(week, sessions, gyms)) {
    d.runs.forEach((s, i) => {
      const time = s.slot === "race" ? "5K" : `${minutes(s)}min`;
      const names = (done: boolean) => (i === 0 ? d.gyms.filter((x) => x.done === done).map((x) => x.name).join(" and ") : "");
      const sub = `${time}${names(true) && ` · ${names(true)} done`}${names(false) && `, then ${names(false)} at the gym`}`;
      rows.push({ key: s.id, date: d.date, title: title(s), sub, done: s.status === "done", tile: tileOf(s), href: `/session/${s.id}` });
    });
    if (!d.runs.length) d.gyms.forEach((g) => rows.push({ key: g.id, date: d.date, title: g.name, sub: "Gym", done: g.done, tile: gymTileOf(g.name), href: `/gym/${g.id}` }));
  }

  // The next workout after today that isn't done, run or gym.
  const nextKey = showNext ? rows.find((t) => t.date > today && !t.done)?.key : undefined;

  if (!rows.length) return <p style={{ ...TYPE.small, color: GREY, margin: "24px 0 0" }}>Nothing planned this week.</p>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 24, color: INK }}>
      {rows.map((t, i) => {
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
            done={t.done}
            style={{ animationDelay: `${(0.1 + i * 0.05).toFixed(2)}s` }}
          />
        );
      })}
    </div>
  );
}
