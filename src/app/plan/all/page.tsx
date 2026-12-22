"use client";
// Plan tab, all 16 weeks, straight under the Week / 16 week overview switch, which stays put while they scroll.
// Opens with this week just below the switch; earlier weeks are above, later weeks below.
// Each week's heading sticks under the switch while its days scroll past, until the next week's takes its place.
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { dayName, dayOfMonth, formatRange, todayNZ } from "@/lib/dates";
import { PHASE_LABEL, WEEKS, weekEnd, weekOf, weekStart } from "@/lib/plan";
import { DIVIDER, GREY, INK, LOOKS, lookOf, minutes, summary, title } from "@/lib/session";
import { useStore } from "@/lib/store";
import { byDayOrder } from "@/lib/week";

/** Space above a week's heading: at rest, and once it's stuck under the switch. */
const HEAD_GAP = 32;
const STUCK_GAP = 8;
/** The days fade out over this height as they pass under a stuck heading. At rest it only covers
    the empty space above the first day's bar and text (LIST_GAP plus the row's own 12px). */
const FADE = 20;
const LIST_GAP = 8;

export default function AllWeeks() {
  const { sessions, gyms } = useStore();
  const today = todayNZ();
  const current = weekOf(today);
  const anchor = useRef<HTMLLIElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  // Space under the last week: enough room for this week to reach the top, even late in the plan.
  const [tail, setTail] = useState(130);
  // How far down the page the week headings stick: the height of the pinned top.
  const [pin, setPin] = useState(0);

  /** Where the pinned top ends: the Plan layout's top bar and switch, the first thing in <main>. */
  const pinnedBottom = () => anchor.current?.closest("main")?.firstElementChild?.getBoundingClientRect().bottom ?? 0;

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

  // Keep the headings under the pinned top, also if its height changes (turning the phone, say).
  useLayoutEffect(() => {
    const top = anchor.current?.closest("main")?.firstElementChild;
    if (!top) return;
    const measure = () => setPin(top.getBoundingClientRect().height);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(top);
    return () => ro.disconnect();
  }, []);

  const backToWeek = () => window.scrollTo({ top: weekScrollY(), behavior: "smooth" });

  return (
    <>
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
          return (
            <li key={w.week} ref={w.week === current ? anchor : undefined}>
              <div
                style={{
                  position: "sticky",
                  // The extra space above it slides up behind the switch, so no days show between the two.
                  top: pin - (HEAD_GAP - STUCK_GAP),
                  zIndex: 5,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: `${HEAD_GAP}px 0 4px`,
                  background: "#FFFFFF",
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 600 }}>Week {w.week}</span>
                <span style={{ fontSize: 13, color: GREY }}>
                  {formatRange(start, end)} · {PHASE_LABEL[w.phase]}
                </span>
                <span
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    top: "100%",
                    left: 0,
                    right: 0,
                    height: FADE,
                    // White at 0, not "transparent", which can look grey part-way in Safari.
                    background: "linear-gradient(to bottom, #FFFFFF, rgba(255, 255, 255, 0))",
                    pointerEvents: "none",
                  }}
                />
              </div>
              <ol style={{ listStyle: "none", margin: 0, padding: `${LIST_GAP}px 0 0` }}>
                {rows.map((r, i) => {
                  const dateLabel = `${dayName(r.date)} ${dayOfMonth(r.date)}`;
                  if (r.gym) {
                    return (
                      <Row key={r.key} first={i === 0} date={dateLabel} bar={LOOKS.gym.dot} name={r.gym.name} sub="Gym" done={r.gym.done} />
                    );
                  }
                  const s = r.run!;
                  const look = lookOf(s);
                  const isRace = s.slot === "race";
                  return (
                    <Row
                      key={r.key}
                      first={i === 0}
                      href={`/session/${s.id}`}
                      date={dateLabel}
                      bar={look.color}
                      name={title(s)}
                      sub={summary(s)}
                      done={s.status === "done"}
                      race={isRace}
                      right={
                        isRace ? null : (
                          <>
                            {s.date === today && s.status !== "done" && (
                              <span style={{ fontSize: 13, fontWeight: 600, color: look === LOOKS.easy || look === LOOKS.long ? INK : look.color }}>Today</span>
                            )}
                            {minutes(s)}min
                          </>
                        )
                      }
                    />
                  );
                })}
              </ol>
            </li>
          );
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

function Row({
  date,
  bar,
  name,
  sub,
  done,
  right,
  race,
  href,
  first,
}: {
  date: string;
  bar: string;
  name: string;
  sub: string;
  done: boolean;
  right?: React.ReactNode;
  race?: boolean;
  href?: string;
  /** A week's first row has no divider above it: the heading's fade is there instead. */
  first?: boolean;
}) {
  const body = (
    <>
      <span style={{ width: 44, flexShrink: 0, fontSize: 12, color: GREY }}>{date}</span>
      <span aria-hidden="true" style={{ width: 3, alignSelf: "stretch", margin: "12px 0", borderRadius: 2, background: bar }} />
      <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
        <span
          style={{
            fontSize: race ? 20 : 16,
            letterSpacing: "-0.01em",
            textDecorationLine: done ? "line-through" : "none",
            textDecorationThickness: "1px",
            fontWeight: done ? 500 : 600,
          }}
        >
          {name}
        </span>
        <span style={{ fontSize: 13, color: GREY, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{sub}</span>
      </span>
      {right && <span style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0, fontSize: 16, fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>{right}</span>}
    </>
  );
  const style: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 14,
    minHeight: race ? 68 : 64,
    borderTop: first ? 0 : `1px solid ${DIVIDER}`,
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
