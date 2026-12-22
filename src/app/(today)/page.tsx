"use client";
// Home (Today tab): today's workout big, then this week as a stack of tickets.
import Link from "next/link";
import { GymSummary, gymKindLabel } from "@/components/GymParts";
import { gymLine, musclesOf } from "@/lib/gym";
import { useRunTick } from "@/components/LogRunSheet";
import { HeaderSpace, PageTitle, Num, Pill, SessionScale, TickButton } from "@/components/ui";
import { formatDay, todayNZ, upNextDay } from "@/lib/dates";
import { weekOf } from "@/lib/plan";
import { clock, km as formatKm, pace, runKm } from "@/lib/format";
import { howItWent } from "@/lib/howItWent";
import { DIVIDER, GREY, INK, LOOKS, cells, headline, lookOf, minutes, ticketTitle, title } from "@/lib/session";
import { useStore } from "@/lib/store";
import type { GymSession, PlannedSession } from "@/lib/types";
import { byDayOrder, daysOfWeek, weekCounts, weekKm } from "@/lib/week";

export default function Home() {
  const { sessions, gyms, activities, toggleGym } = useStore();
  const { tick, sheet } = useRunTick();
  const today = todayNZ();
  const week = weekOf(today);

  const todayRuns = sessions.filter((s) => s.date === today).sort(byDayOrder);
  const todayGyms = gyms.filter((g) => g.date === today);
  const heroRun = todayRuns.find((s) => s.status !== "done");
  const doneRuns = todayRuns.filter((s) => s.status === "done");
  const nextRun = sessions.filter((s) => s.date > today && s.status !== "done").sort(byDayOrder)[0];
  // A done gym session shrinks to a "Complete" row, like a done run. While today's run is still to do it stays struck through under it.
  const openGyms = todayGyms.filter((g) => !g.done);
  const doneGyms = heroRun ? [] : todayGyms.filter((g) => g.done);
  const anyDone = doneRuns.length > 0 || doneGyms.length > 0;
  const gymHero = todayRuns.length ? null : (openGyms[0] ?? null);
  // What's next once today is done: a gym session if it comes before the next run (a run wins on the same day).
  const nextGym = gyms.filter((g) => g.date > today && !g.done).sort((a, b) => a.date.localeCompare(b.date))[0];
  const nextIsGym = nextGym && (!nextRun || nextGym.date < nextRun.date) ? nextGym : null;

  // The week's "Next up" pill goes on the next workout, gym included, but only when nothing today still needs doing.
  const todayOpen = Boolean(heroRun || openGyms.length);

  // On a rest day, or once today's workout is done, "Up next" is the heading above the next workout, in place of "Today". The day starts the line under it.
  const next = !heroRun && !gymHero ? (nextIsGym ?? nextRun ?? null) : null;

  const counts = weekCounts(week, sessions, gyms);

  return (
    <main className="screen">
      <HeaderSpace />
      {(heroRun || gymHero || (!next && !anyDone)) && <PageTitle>Today</PageTitle>}

      {doneRuns.map((s) => (
        <CompleteRun key={s.id} session={s} />
      ))}
      {doneGyms.map((g) => (
        <CompleteGym key={g.id} gym={g} />
      ))}

      {heroRun ? (
        <RunHero
          session={heroRun}
          onTick={() => tick(heroRun)}
          extra={[...todayGyms.map((g) => <AlsoGym key={g.id} gym={g} onTick={() => toggleGym(g.id)} />)]}
        />
      ) : gymHero ? (
        <GymHero gym={gymHero} onTick={() => toggleGym(gymHero.id)} others={openGyms.slice(1)} onTickOther={toggleGym} />
      ) : (
        <>
          {openGyms.length > 0 && (
            <div style={{ marginTop: 8 }}>
              {openGyms.map((g) => (
                <AlsoGym key={g.id} gym={g} onTick={() => toggleGym(g.id)} />
              ))}
            </div>
          )}
          {next && <PageTitle style={{ marginTop: 24 }}>Up next</PageTitle>}
          {nextIsGym ? <GymHero gym={nextIsGym} day={upNextDay(nextIsGym.date, today)} /> : nextRun && <RunHero session={nextRun} day={upNextDay(nextRun.date, today)} />}
          {!nextRun && !nextIsGym && !anyDone && (
            <p style={{ marginTop: 30, fontSize: 22, fontWeight: "var(--display-weight)", letterSpacing: "-0.03em" }}>That’s the plan done.</p>
          )}
        </>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600, marginTop: 34 }}>
        <span>This week</span>
        <span style={{ color: GREY, fontWeight: 500 }}>
          {formatKm(weekKm(week, activities))}km&nbsp;&nbsp;•&nbsp;&nbsp;{counts.done} / {counts.total}
        </span>
      </div>
      <WeekStack week={week} today={today} showNext={!todayOpen} />
      {sheet}
    </main>
  );
}

/** "Saturday: Long run", the line under "Up next": the day regular, the name medium and darker. */
function DayLine({ day, name, rest }: { day: string; name: string; rest?: string }) {
  return (
    <span style={{ fontWeight: 400 }}>
      {day} <span style={{ color: INK, fontWeight: 500 }}>{name}</span>
      {rest}
    </span>
  );
}

/** Today's run with its tick, or (with a day and no onTick) the next one coming up. */
function RunHero({
  session,
  day,
  onTick,
  extra,
}: {
  session: PlannedSession;
  day?: string;
  onTick?: () => void;
  extra?: React.ReactNode[];
}) {
  const look = lookOf(session);
  const h = headline(session);
  const c = cells(session);
  const isLong = session.prescription.type === "long" || (session.prescription.type === "easy" && !session.prescription.strides);
  const big = h.big.length >= 6 ? 70 : 84;
  return (
    <section aria-label={onTick ? "Today’s session" : "Next session"} style={{ display: "flex", flexDirection: "column", marginTop: 24 }}>
      <Link href={`/session/${session.id}`} style={{ display: "contents" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 500, color: GREY }}>
          {day ? (
            <DayLine day={day} name={title(session)} rest={session.source === "manual" ? " · Manual" : undefined} />
          ) : (
            <span>
              {title(session)}
              {session.source === "manual" && " · Manual"}
            </span>
          )}
          <span>{minutes(session)}min</span>
        </div>
      </Link>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginTop: 8 }}>
        <Link href={`/session/${session.id}`}>
          <h2 style={{ margin: 0, fontSize: big, lineHeight: 0.95, fontWeight: "var(--display-weight)", letterSpacing: "-0.065em" }}>
            {h.big}
            <span style={{ fontSize: 24, letterSpacing: "-0.02em", marginLeft: 4 }}>{h.unit}</span>
          </h2>
        </Link>
        {onTick && <TickButton done={session.status === "done"} color={look.color} onClick={onTick} label={title(session).toLowerCase()} style={{ marginBottom: 6 }} />}
      </div>
      <SessionScale session={session} marginTop={isLong ? 20 : 24} />
      <div style={{ display: "grid", gridTemplateColumns: c.columns, columnGap: 8, marginTop: 18, paddingBottom: 26, borderBottom: `1px solid ${DIVIDER}` }}>
        {c.cells.map((cell, i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
            <span style={{ fontSize: 28, lineHeight: 1, fontWeight: "var(--display-weight)", letterSpacing: "-0.045em", whiteSpace: "nowrap" }}>
              {cell.value}
              {cell.unit && <span style={{ fontSize: 13, letterSpacing: 0, marginLeft: 2 }}>{cell.unit}</span>}
            </span>
            <span style={{ fontSize: 13, color: GREY }}>{cell.label}</span>
          </div>
        ))}
      </div>
      {extra}
    </section>
  );
}

function AlsoGym({ gym, onTick }: { gym: GymSession; onTick: () => void }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "24px 0 26px", borderBottom: `1px solid ${DIVIDER}` }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, minWidth: 0, opacity: gym.done ? 0.5 : 1 }}>
        <span style={{ fontSize: 13, color: GREY }}>
          <span style={{ color: INK, fontWeight: 600 }}>Gym</span> · also today
        </span>
        <span style={{ fontSize: 26, lineHeight: 1.05, fontWeight: "var(--display-weight)", letterSpacing: "-0.035em", textDecoration: gym.done ? "line-through" : undefined }}>
          {gym.name}
        </span>
      </div>
      <TickButton done={gym.done} color={LOOKS.gym.color} onClick={onTick} label="gym" />
    </div>
  );
}

/** Today's gym session with its tick, or (with a day and no onTick) the next one coming up. */
function GymHero({
  gym,
  day,
  onTick,
  others = [],
  onTickOther,
}: {
  gym: GymSession;
  day?: string;
  onTick?: () => void;
  others?: GymSession[];
  onTickOther?: (id: string) => void;
}) {
  // Strength sessions with muscles picked: "Gym · strength" goes under the name. For classes and the rest it's above,
  // and always when it's up next, as the day starts that line.
  const plain = !day && !gym.is_class && musclesOf(gym).length > 0;
  const kindLine = day ? (
    <DayLine day={day} name="Gym" rest={` · ${gymKindLabel(gym)}`} />
  ) : (
    <span>
      <span style={{ color: INK, fontWeight: 600 }}>Gym</span> · {gymKindLabel(gym)}
    </span>
  );
  const name = (
    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, marginTop: plain ? 0 : 8 }}>
      <Link href={`/gym/${gym.id}`} className="press" style={{ display: "flex", flexDirection: "column", minWidth: 0, flex: 1 }}>
        <h2 style={{ margin: 0, minWidth: 0, fontSize: 54, lineHeight: 0.95, fontWeight: "var(--display-weight)", letterSpacing: "-0.055em" }}>{gym.name}</h2>
      </Link>
      {onTick && <TickButton done={gym.done} color={LOOKS.gym.color} onClick={onTick} label="gym" style={{ marginBottom: 4 }} />}
    </div>
  );
  return (
    <section aria-label={onTick ? "Today’s session" : "Next session"} style={{ display: "flex", flexDirection: "column", marginTop: 24 }}>
      {plain ? (
        <>
          {name}
          <div style={{ fontSize: 13, fontWeight: 500, color: GREY, marginTop: 10 }}>{kindLine}</div>
        </>
      ) : (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 500, color: GREY }}>
            {kindLine}
            {onTick && <span>No run today</span>}
          </div>
          {name}
        </>
      )}
      <Link href={`/gym/${gym.id}`} aria-label={`Open ${gym.name}`} className="press" style={{ display: "block" }}>
        <GymSummary gym={gym} marginTop={plain ? 14 : 18} />
      </Link>
      <div style={{ marginTop: 26, borderBottom: `1px solid ${DIVIDER}` }} />
      {others.map((g) => (
        <AlsoGym key={g.id} gym={g} onTick={() => onTickOther?.(g.id)} />
      ))}
    </section>
  );
}

function CompleteRun({ session }: { session: PlannedSession }) {
  const { activities } = useStore();
  const look = lookOf(session);
  const h = headline(session);
  // Design 08: "5:24/km avg · 38:20 · blocks on target", with the distance on the right.
  const a = activities.find((x) => x.planned_session_id === session.id) ?? null;
  const went = a ? howItWent(session, a) : null;
  const line = [a?.avg_pace_s_per_km ? `${pace(a.avg_pace_s_per_km)}/km avg` : "", a?.time_s ? clock(a.time_s) : "", went?.short ?? ""].filter(Boolean).join(" · ");
  return (
    <CompleteRow
      href={`/session/${session.id}`}
      look={look}
      name={title(session)}
      detail={`${h.big}${h.unit ?? ""}`}
      line={line}
      right={a?.distance_km ? `${runKm(a.distance_km)}km` : undefined}
    />
  );
}

/** "Pull Gym" with what it worked under it, or for a class its time and place. */
function CompleteGym({ gym }: { gym: GymSession }) {
  return <CompleteRow href={`/gym/${gym.id}`} look={LOOKS.gym} name={gym.name} detail="Gym" line={gymLine(gym)} />;
}

/** A finished workout, small, at the top of Home. */
function CompleteRow({ href, look, name, detail, line, right }: { href: string; look: typeof LOOKS.gym; name: string; detail: string; line: string; right?: string }) {
  return (
    <Link
      href={href}
      aria-label={`${name}, complete`}
      className="press"
      style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 32, paddingBottom: 30, borderBottom: `1px solid ${DIVIDER}` }}
    >
      <span style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12 }}>
        <span style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, color: look.color === LOOKS.easy.color ? "#4B57E8" : look.color }}>
            <span style={{ width: 18, height: 18, borderRadius: 9, background: look.color, color: look.pillText, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            Complete
          </span>
          <span style={{ fontSize: 21, lineHeight: 1.2, fontWeight: "var(--name-weight)", letterSpacing: "-0.03em" }}>
            {name} <span style={{ color: GREY }}>{detail}</span>
          </span>
          {line && <span style={{ fontSize: 13, color: GREY }}>{line}</span>}
        </span>
        {right && <span style={{ fontSize: 16, fontWeight: 500, paddingBottom: 3, flexShrink: 0 }}>{right}</span>}
      </span>
    </Link>
  );
}

/** This week as overlapping tickets, one per run; a gym on the same day rides along as "+ name". */
function WeekStack({ week, today, showNext }: { week: number; today: string; showNext: boolean }) {
  const { sessions, gyms } = useStore();
  const days = daysOfWeek(week, sessions, gyms);
  type T = { key: string; date: string; title: string; extra?: string; extraDone?: boolean; done: boolean; look: typeof LOOKS.gym; right: React.ReactNode; href?: string; id?: string; isToday: boolean };
  const tickets: T[] = [];
  for (const d of days) {
    d.runs.forEach((s, i) => {
      const g = i === 0 ? d.gyms : [];
      tickets.push({
        key: s.id,
        id: s.id,
        date: d.date,
        title: ticketTitle(s),
        extra: g.length ? `+ ${g.map((x) => x.name).join(", ")}` : undefined,
        extraDone: g.length ? g.every((x) => x.done) : undefined,
        done: s.status === "done",
        look: lookOf(s),
        right: s.slot === "race" ? <span style={{ fontSize: 14 }}>5K</span> : <Num value={minutes(s)} unit="min" size={20} unitSize={12} />,
        href: `/session/${s.id}`,
        isToday: d.date === today,
      });
    });
    if (!d.runs.length) {
      d.gyms.forEach((g) =>
        tickets.push({
          key: g.id,
          date: d.date,
          title: g.name,
          done: g.done,
          look: LOOKS.gym,
          right: <span style={{ fontSize: 14 }}>Gym</span>,
          href: `/gym/${g.id}`,
          isToday: d.date === today,
        }),
      );
    }
  }

  // The next workout after today that isn't done, run or gym.
  const nextKey = showNext ? tickets.find((t) => t.date > today && !t.done)?.key : undefined;

  if (!tickets.length) {
    return <p style={{ fontSize: 14, color: GREY, marginTop: 14 }}>Nothing planned this week.</p>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", marginTop: 14 }}>
      {tickets.map((t, i) => {
        const pill = t.isToday && !t.done ? "Today" : t.key === nextKey ? "Next up" : null;
        const faded = t.done ? 0.5 : 1;
        const body = (
          <>
            <span style={{ display: "flex", alignItems: "baseline", gap: 10, minWidth: 0, overflow: "hidden", paddingRight: 10, opacity: faded }}>
              <span style={{ fontSize: 12, fontWeight: 500, width: 28, flexShrink: 0 }}>{formatDay(t.date).slice(0, 3)}</span>
              <span
                style={{
                  fontSize: 21,
                  fontWeight: "var(--name-weight)",
                  letterSpacing: "-0.03em",
                  whiteSpace: "nowrap",
                  textDecorationLine: t.done ? "line-through" : "none",
                  textDecorationThickness: "1.5px",
                }}
              >
                {t.title}
              </span>
              {t.extra && (
                <span
                  style={{
                    fontSize: 12,
                    opacity: 0.75,
                    marginLeft: -5,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    minWidth: 0,
                    fontWeight: 500,
                    textDecoration: t.extraDone ? "line-through" : undefined,
                  }}
                >
                  {t.extra}
                </span>
              )}
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0, opacity: faded }}>
              {pill && (
                <Pill bg={t.look.color} color={t.look.pillText}>
                  {pill}
                </Pill>
              )}
              <span style={{ minWidth: 60, textAlign: "right", fontSize: 20, fontWeight: 500, letterSpacing: "-0.03em" }}>{t.right}</span>
            </span>
          </>
        );
        const style: React.CSSProperties = {
          height: 64,
          marginTop: i === 0 ? 0 : -16,
          borderRadius: "20px 20px 0 0",
          // Done: the tint half way to white, as the Plan week view's half-faded tiles look. Solid, because the tickets overlap.
          background: t.done ? `color-mix(in srgb, ${t.look.tint} 50%, #ffffff)` : t.look.tint,
          padding: "14px 16px 0",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          color: INK,
          animationDelay: `${(0.15 + i * 0.06).toFixed(2)}s`,
        };
        return t.href ? (
          <Link key={t.key} href={t.href} className="strip press" style={style}>
            {body}
          </Link>
        ) : (
          <div key={t.key} className="strip" style={style}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
