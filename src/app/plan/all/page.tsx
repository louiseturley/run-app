"use client";
// Plan tab, all 16 weeks. The top (week count, days to go and the 16 pieces) stays put; the weeks scroll under it.
// Opens with this week just below the top; earlier weeks are above, later weeks below.
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { dayName, dayOfMonth, daysBetween, formatRange, todayNZ } from "@/lib/dates";
import { PHASE_LABEL, RACE_DATE, TOTAL_WEEKS, WEEKS, weekEnd, weekOf, weekStart } from "@/lib/plan";
import { DIVIDER, GREY, INK, LOOKS, lookOf, minutes, summary, title, type Look } from "@/lib/session";
import { useStore } from "@/lib/store";
import { byDayOrder } from "@/lib/week";


export default function AllWeeks() {
  const { sessions, gyms } = useStore();
  const today = todayNZ();
  const current = weekOf(today);
  const anchor = useRef<HTMLLIElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  // Space under the last week: enough room for this week to reach the top, even late in the plan.
  const [tail, setTail] = useState(130);

  /** Where the pinned top ends: the layout's top bar and switch, then the week count and its 16 pieces. */
  const pinnedBottom = () => top.current?.getBoundingClientRect().bottom ?? 0;

  /** Where the page has to scroll to put this week's heading just under the fixed top. */
  const weekScrollY = () => {
    const el = anchor.current;
    const head = pinnedBottom();
    return el ? el.getBoundingClientRect().top + window.scrollY - head : 0;
  };

  // Before the first paint, so the page opens on this week rather than jumping to it.
  useLayoutEffect(() => {
    const el = anchor.current;
    if (!el) return;
    const head = pinnedBottom();
    const below = (end.current?.getBoundingClientRect().top ?? 0) - el.getBoundingClientRect().top;
    const need = Math.max(130, window.innerHeight - head - below);
    if (end.current) end.current.style.height = `${need}px`; // now, so the scroll below has room
    setTail(need);
    window.scrollTo({ top: weekScrollY() });
    const io = new IntersectionObserver(([e]) => setAway(!e.isIntersecting), { rootMargin: `-${Math.round(head)}px 0px -40% 0px` });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const backToWeek = () => window.scrollTo({ top: weekScrollY(), behavior: "smooth" });

  const daysToGo = daysBetween(today, RACE_DATE);

  return (
    <>
      {/* Pinned just under the Plan layout's top bar and switch. White to the screen edges, so nothing shows beside it. */}
      <div
        ref={top}
        style={{
          position: "sticky",
          top: "var(--plan-head, 0px)",
          zIndex: 20,
          background: "#FFFFFF",
          margin: "0 -24px",
          padding: "0 24px",
        }}
      >
        <div style={{ borderBottom: `1px solid ${DIVIDER}`, paddingBottom: 28 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", paddingTop: 32, fontSize: 18, letterSpacing: "-0.01em", fontWeight: 500, color: GREY }}>
            <span>
              <span style={{ color: INK, fontWeight: 600 }}>Week {current}</span> of {TOTAL_WEEKS}
            </span>
            {daysToGo >= 0 && <span>{daysToGo === 0 ? "Race day" : `${daysToGo} day${daysToGo === 1 ? "" : "s"} to go`}</span>}
          </div>
          {/* One piece per week, dark up to and including this one. */}
          <div aria-hidden="true" style={{ display: "flex", gap: 3, marginTop: 22 }}>
            {WEEKS.map((w) => (
              <span key={w.week} style={{ flex: 1, height: 6, borderRadius: 3, background: w.week <= current ? INK : "#EEF0EC" }} />
            ))}
          </div>
        </div>
      </div>

      <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {WEEKS.map((w) => {
          const start = weekStart(w.week);
          const end = weekEnd(w.week);
          const runs = sessions.filter((s) => s.date >= start && s.date <= end).sort(byDayOrder);
          const gym = gyms.filter((g) => g.date >= start && g.date <= end);
          const rows = [
            ...runs.map((s) => ({ date: s.date, order: 0, key: s.id, run: s, gym: null })),
            ...gym.map((g) => ({ date: g.date, order: 1, key: g.id, run: null, gym: g })),
          ].sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
          return [
            <li
              key={`h${w.week}`}
              ref={w.week === current ? anchor : undefined}
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "32px 0 12px", scrollMarginTop: 12 }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Week {w.week}</span>
                <span style={{ fontSize: 13, color: GREY }}>
                  {formatRange(start, end)} · {PHASE_LABEL[w.phase]}
                </span>
              </span>
            </li>,
            ...rows.map((r) => {
              const dateLabel = `${dayName(r.date)} ${dayOfMonth(r.date)}`;
              if (r.gym) {
                return (
                  <Row key={r.key} date={dateLabel} look={LOOKS.gym} name={r.gym.name} sub="Gym" done={r.gym.done} />
                );
              }
              const s = r.run!;
              const look = lookOf(s);
              const isRace = s.slot === "race";
              return (
                <Row
                  key={r.key}
                  href={`/session/${s.id}`}
                  date={dateLabel}
                  look={look}
                  name={title(s)}
                  sub={summary(s)}
                  done={s.status === "done"}
                  race={isRace}
                  right={
                    isRace ? null : (
                      <>
                        {s.date === today && s.status !== "done" && (
                          <span style={{ fontSize: 13, fontWeight: 600 }}>Today</span>
                        )}
                        {minutes(s)}min
                      </>
                    )
                  }
                />
              );
            }),
          ];
        })}
      </ol>
      <div ref={end} style={{ height: tail, flexShrink: 0 }} />

      {away && (
        <button
          type="button"
          onClick={backToWeek}
          className="fade-in"
          style={{
            position: "fixed",
            left: "50%",
            transform: "translateX(-50%)",
            bottom: "calc(max(22px, env(safe-area-inset-bottom)) + 84px)",
            zIndex: 30,
            display: "flex",
            alignItems: "center",
            gap: 6,
            height: 36,
            padding: "0 14px",
            border: 0,
            borderRadius: 999,
            background: INK,
            color: "#FFFFFF",
            fontSize: 13,
            fontWeight: 600,
            whiteSpace: "nowrap",
          }}
        >
          Back to this week
        </button>
      )}
    </>
  );
}

/** The day, then the workout as a tile in its session colour. Race day has no tile: a bigger name and a dark bar. */
function Row({
  date,
  look,
  name,
  sub,
  done,
  right,
  race,
  href,
}: {
  date: string;
  look: Look;
  name: string;
  sub: string;
  done: boolean;
  right?: React.ReactNode;
  race?: boolean;
  href?: string;
}) {
  const body = (
    <>
      <span style={{ width: 44, flexShrink: 0, fontSize: 12, color: GREY }}>{date}</span>
      {race && <span aria-hidden="true" style={{ width: 3, alignSelf: "stretch", margin: "12px 0", borderRadius: 2, background: look.color }} />}
      <span
        style={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          alignItems: "center",
          gap: 14,
          ...(race ? {} : { minHeight: 72, padding: "0 20px", borderRadius: 12, background: look.tint }),
        }}
      >
        <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
          <span
            style={{
              fontSize: race ? 20 : 16,
              fontWeight: race ? 600 : 500,
              letterSpacing: "-0.01em",
              textDecorationLine: done ? "line-through" : "none",
              textDecorationThickness: "1px",
            }}
          >
            {name}
          </span>
          <span style={{ fontSize: 13, color: GREY, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{sub}</span>
        </span>
        {right && <span style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0, fontSize: 16, fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>{right}</span>}
      </span>
    </>
  );
  const style: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 14,
    marginTop: 12,
    ...(race ? { minHeight: 68, borderTop: `1px solid ${DIVIDER}` } : {}),
    opacity: done ? 0.5 : 1,
    color: INK,
  };
  return (
    <li>
      {href ? (
        <Link href={href} className="press" style={style}>
          {body}
        </Link>
      ) : (
        <div style={style}>{body}</div>
      )}
    </li>
  );
}
