"use client";
// Plan tab, all 16 weeks, straight under the Week / 16 week overview switch, which stays put while they scroll.
// Opens with this week just below the switch; earlier weeks are above, later weeks below.
// Each week's heading sticks under the switch while its days scroll past, until the next week's takes its place.
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { dayName, dayOfMonth, formatRange, todayNZ } from "@/lib/dates";
import { PHASE_LABEL, WEEKS, weekEnd, weekOf, weekStart } from "@/lib/plan";
import { DONE_FADE, TYPE } from "@/components/ui";
import { GREY, INK, SUBTLE, minutes, summary, title } from "@/lib/session";
import { useStore } from "@/lib/store";
import { byDayOrder } from "@/lib/week";

/** Space above a week's heading, and the grey band above that. The first week has neither, and a stuck heading loses both. */
const HEAD_GAP = 32;
const BAND = 4;
/** Space from a heading to its first row: part of it sticks with the heading, and the grey line under a stuck heading fills the rest. */
const UNDER_HEAD = 16;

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
    const above = current > 1 ? HEAD_GAP + BAND : 0;
    return el ? el.getBoundingClientRect().top + window.scrollY - head + above : 0;
  };

  // Before the first paint, so the page opens on this week rather than jumping to it.
  useLayoutEffect(() => {
    const el = anchor.current;
    if (!el) return;
    const head = pinnedBottom();
    const below = (end.current?.getBoundingClientRect().top ?? 0) - el.getBoundingClientRect().top;
    const need = Math.max(130, window.innerHeight - head - below + HEAD_GAP + BAND);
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

  // The grey band above a week moves under its heading: it grows there over the first few px that the days pass beneath.
  const list = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    const update = () => {
      for (const [i, li] of [...(list.current?.children ?? [])].entries()) {
        const head = li.firstElementChild as HTMLElement;
        const past = pin - (li.getBoundingClientRect().top + (i ? HEAD_GAP + BAND : 0));
        (head.lastElementChild as HTMLElement).style.height = `${Math.min(Math.max(past, 0), BAND)}px`;
      }
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [pin]);

  const backToWeek = () => window.scrollTo({ top: weekScrollY(), behavior: "smooth" });

  return (
    <>
      <ol ref={list} style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {WEEKS.map((w, n) => {
          const start = weekStart(w.week);
          const end = weekEnd(w.week);
          const runs = sessions.filter((s) => s.date >= start && s.date <= end).sort(byDayOrder);
          const gym = gyms.filter((g) => g.date >= start && g.date <= end);
          const rows = [
            ...runs.map((s) => ({ date: s.date, order: 0, key: s.id, run: s, gym: null })),
            ...gym.map((g) => ({ date: g.date, order: 1, key: g.id, run: null, gym: g })),
          ].sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
          return (
            <li key={w.week} ref={w.week === current ? anchor : undefined} style={{ borderTop: n ? `${BAND}px solid ${SUBTLE}` : 0 }}>
              <div
                style={{
                  position: "sticky",
                  // The space above it slides up behind the switch, so no days show between the two.
                  top: pin - (n ? HEAD_GAP : 0),
                  zIndex: 5,
                  display: "flex",
                  flexDirection: "column",
                  gap: 4,
                  padding: `${n ? HEAD_GAP : 0}px 24px ${UNDER_HEAD}px`,
                  background: "#FFFFFF",
                }}
              >
                <span style={TYPE.h20}>Week {w.week}</span>
                <span style={{ ...TYPE.small, color: GREY }}>
                  {formatRange(start, end)} · {PHASE_LABEL[w.phase]}
                </span>
                <span aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: "100%", height: 0, background: SUBTLE }} />
              </div>
              {/* The space under a week is in here, so its heading stays put until the next week's band meets the one under it and the two become one. */}
              <ol style={{ listStyle: "none", margin: 0, padding: `${BAND}px 24px 32px` }}>
                {rows.map((r, i) => {
                  const isToday = r.date === today;
                  const day = { first: i === 0, last: i === rows.length - 1, today: isToday, date: isToday ? "Today" : `${dayName(r.date)} ${dayOfMonth(r.date)}` };
                  if (r.gym) return <Row key={r.key} {...day} name={r.gym.name} sub="Gym" done={r.gym.done} />;
                  const s = r.run!;
                  return (
                    <Row key={r.key} {...day} href={`/session/${s.id}`} name={title(s)} sub={summary(s)} done={s.status === "done"} right={s.slot === "race" ? undefined : `${minutes(s)}min`} />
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
            bottom: "calc(var(--nav-h) + 16px)",
            zIndex: 19,
            height: 40,
            padding: "0 16px",
            border: 0,
            borderRadius: 999,
            background: INK,
            color: "#FFFFFF",
            ...TYPE.smallMedium,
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
  today,
  name,
  sub,
  done,
  right,
  href,
  first,
  last,
}: {
  date: string;
  today: boolean;
  name: string;
  sub: string;
  done: boolean;
  right?: string;
  href?: string;
  /** No divider or space above a week's first row, and none below its last. */
  first: boolean;
  last: boolean;
}) {
  const body = (
    <>
      <span style={{ ...TYPE.small, width: 60, flexShrink: 0, color: today ? INK : GREY }}>{date}</span>
      <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
        <span style={TYPE.bodyMedium}>{name}</span>
        <span style={{ ...TYPE.small, color: today ? INK : GREY, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{sub}</span>
      </span>
      {right && <span style={{ ...TYPE.smallMedium, flexShrink: 0 }}>{right}</span>}
    </>
  );
  const row = { display: "flex", alignItems: "center", gap: 16, padding: `${first ? 0 : 12}px 0 ${last ? 0 : 12}px`, opacity: done ? DONE_FADE : 1 } as const;
  return (
    <li style={{ borderTop: first ? 0 : `1px solid ${SUBTLE}` }}>
      {href ? (
        <Link href={href} aria-label={`${date}, ${name}${done ? ", done" : ""}`} className="press" style={row}>
          {body}
        </Link>
      ) : (
        <div style={row}>{body}</div>
      )}
    </li>
  );
}
