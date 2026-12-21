"use client";
// Home (Today tab): today's workout big, then this week as a stack of tickets.
import Link from "next/link";
import { GymSummary, gymKindLabel } from "@/components/GymParts";
import { musclesOf } from "@/lib/gym";
import { useRunTick } from "@/components/LogRunSheet";
import { HeaderSpace, HeadPill, PageTitle, Num, Pill, SessionScale, TickButton } from "@/components/ui";
import { formatDay, todayNZ } from "@/lib/dates";
import { weekOf } from "@/lib/plan";
import { clock, km as formatKm, pace } from "@/lib/format";
import { howItWent } from "@/lib/howItWent";
import { DIVIDER, GREY, INK, LOOKS, cells, headline, lookOf, minutes, ticketTitle, title } from "@/lib/session";
import { useStore } from "@/lib/store";
import type { GymSession, PlannedSession } from "@/lib/types";
import { byDayOrder, daysOfWeek, weekCounts } from "@/lib/week";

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
  const gymHero = !todayRuns.length && todayGyms.length ? todayGyms[0] : null;
  // What's next once today is done: a gym session if it comes before the next run (a run wins on the same day).
  const nextGym = gyms.filter((g) => g.date > today && !g.done).sort((a, b) => a.date.localeCompare(b.date))[0];
  const nextIsGym = nextGym && (!nextRun || nextGym.date < nextRun.date) ? nextGym : null;

  // The week's "Next up" pill goes on the next workout, gym included, but only when nothing today still needs doing.
  const todayOpen = Boolean(heroRun || todayGyms.some((g) => !g.done));

  const counts = weekCounts(week, sessions, gyms);
  const weekIds = new Set(sessions.filter((s) => s.week === week && s.status === "done").map((s) => s.id));
  const weekKm = activities.reduce((sum, a) => sum + (a.planned_session_id && weekIds.has(a.planned_session_id) ? (a.distance_km ?? 0) : 0), 0);

  return (
    <main className="screen">
      <HeaderSpace />
      <PageTitle>Today</PageTitle>

      {doneRuns.map((s) => (
        <CompleteRow key={s.id} session={s} />
      ))}

      {heroRun ? (
        <RunHero
          session={heroRun}
          pill="Today"
          onTick={() => tick(heroRun)}
          extra={[...todayGyms.map((g) => <AlsoGym key={g.id} gym={g} onTick={() => toggleGym(g.id)} />)]}
        />
      ) : gymHero ? (
        <GymHero gym={gymHero} onTick={() => toggleGym(gymHero.id)} others={todayGyms.slice(1)} onTickOther={toggleGym} />
      ) : (
        <>
          {todayGyms.length > 0 && (
            <div style={{ marginTop: 8 }}>
              {todayGyms.map((g) => (
                <AlsoGym key={g.id} gym={g} onTick={() => toggleGym(g.id)} />
              ))}
            </div>
          )}
          {nextIsGym ? (
            <GymHero gym={nextIsGym} pill={`Next up · ${formatDay(nextIsGym.date)}`} />
          ) : (
            nextRun && <RunHero session={nextRun} pill={`Next up · ${formatDay(nextRun.date)}`} />
          )}
          {!nextRun && !nextIsGym && !doneRuns.length && (
            <p style={{ marginTop: 30, fontSize: 22, fontWeight: "var(--display-weight)", letterSpacing: "-0.03em" }}>That’s the plan done.</p>
          )}
        </>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600, marginTop: 34 }}>
        <span>This week</span>
        <span style={{ color: GREY, fontWeight: 500 }}>
          {formatKm(weekKm)}km&nbsp;&nbsp;•&nbsp;&nbsp;{counts.done} / {counts.total}
        </span>
      </div>
      <WeekStack week={week} today={today} showNext={!todayOpen} />
      {sheet}
    </main>
  );
}

function RunHero({
  session,
  pill,
  onTick,
  extra,
}: {
  session: PlannedSession;
  pill: string;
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
      {pill !== "Today" && <HeadPill>{pill}</HeadPill>}
      <Link href={`/session/${session.id}`} style={{ display: "contents" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 500, color: GREY }}>
          <span>
            {title(session)}
            {session.source === "manual" && " · Manual"}
          </span>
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

/** Today's gym session with its tick, or (with no onTick) the next one coming up. */
function GymHero({
  gym,
  pill = "Today",
  onTick,
  others = [],
  onTickOther,
}: {
  gym: GymSession;
  pill?: string;
  onTick?: () => void;
  others?: GymSession[];
  onTickOther?: (id: string) => void;
}) {
  // Strength sessions with muscles picked: no pill (it clashed with the muscle chips). "Next up · Tue 22 Dec" or
  // "Today" sits in a line above the name, and "Gym · strength" goes under it. Classes and the rest keep the pill.
  const plain = !gym.is_class && musclesOf(gym).length > 0;
  const [word, ...rest] = pill.split(" · ");
  // The page heading already says "Today", so today's session has no pill or "Today" line.
  const isToday = pill === "Today";
  const kindLine = (
    <span>
      <span style={{ color: INK, fontWeight: 600 }}>Gym</span> · {gymKindLabel(gym)}
    </span>
  );
  const name = (
    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, marginTop: plain ? (isToday ? 0 : 10) : 8 }}>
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
          {!isToday && (
            <div style={{ fontSize: 13, fontWeight: 500, color: GREY, marginBottom: -2 }}>
              <span style={{ color: INK, fontWeight: 600 }}>{word}</span>
              {rest.length > 0 && ` · ${rest.join(" · ")}`}
            </div>
          )}
          {name}
          <div style={{ fontSize: 13, fontWeight: 500, color: GREY, marginTop: 10 }}>{kindLine}</div>
        </>
      ) : (
        <>
          {!isToday && <HeadPill>{pill}</HeadPill>}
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

function CompleteRow({ session }: { session: PlannedSession }) {
  const { activities } = useStore();
  const look = lookOf(session);
  const h = headline(session);
  // Design 08: "5:24/km avg · 38:20 · blocks on target", with the distance on the right.
  const a = activities.find((x) => x.planned_session_id === session.id) ?? null;
  const went = a ? howItWent(session, a) : null;
  const line = [a?.avg_pace_s_per_km ? `${pace(a.avg_pace_s_per_km)}/km avg` : "", a?.time_s ? clock(a.time_s) : "", went?.short ?? ""].filter(Boolean).join(" · ");
  return (
    <Link
      href={`/session/${session.id}`}
      aria-label={`${title(session)}, complete`}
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
        <span style={{ fontSize: 28, lineHeight: 1.05, fontWeight: "var(--display-weight)", letterSpacing: "-0.04em" }}>
          {title(session)}{" "}
          <span style={{ color: GREY }}>
            {h.big}
            {h.unit}
          </span>
        </span>
        {line && <span style={{ fontSize: 13, color: GREY }}>{line}</span>}
        </span>
        {a?.distance_km ? <span style={{ fontSize: 16, fontWeight: 500, paddingBottom: 3, flexShrink: 0 }}>{formatKm(a.distance_km)}km</span> : null}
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
