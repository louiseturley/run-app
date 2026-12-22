"use client";
// Plan tab, week view. This week and next can be changed: hold and drag to move, or add a workout.
// Past weeks and weeks after next are read-only (the adaptive rules may rewrite them).
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AddSheet } from "@/components/AddSheet";
import { ChevronLeft, ChevronRight, GripIcon, Pill, PlusIcon } from "@/components/ui";
import { dayName, dayOfMonth, formatRange, todayNZ } from "@/lib/dates";
import { km as formatKm } from "@/lib/format";
import { PHASE_LABEL, TOTAL_WEEKS, WEEKS, phaseOf, weekEnd, weekOf, weekStart } from "@/lib/plan";
import { DIVIDER, GREY, INK, LOOKS, lookOf, minutes, ticketTitle, type Look } from "@/lib/session";
import { useStore } from "@/lib/store";
import { daysOfWeek, weekCounts, weekKm } from "@/lib/week";

const WEEK_KEY = "plan-week";
// Swiping between weeks.
const PANEL_GAP = 48; // space between one week and the next as they slide
const SETTLE_MS = 260; // how long the week takes to finish sliding after letting go
const SWIPE_LOCK = 10; // px the finger moves before deciding between a swipe and a scroll

interface Tile {
  id: string;
  kind: "run" | "gym";
  date: string;
  title: string;
  look: Look;
  right: React.ReactNode;
  done: boolean;
  manual: boolean;
}

interface Drag {
  tile: Tile;
  x: number;
  y: number;
  offsetY: number;
  left: number;
  width: number;
  target: string | null;
}

export default function PlanWeek() {
  const router = useRouter();
  const { sessions, gyms, activities, moveSession, moveGym } = useStore();
  const today = todayNZ();
  const current = weekOf(today);
  const [week, setWeek] = useState(current);
  const [adding, setAdding] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dayRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const press = useRef<{ timer: number; x: number; y: number; tile: Tile; el: HTMLElement } | null>(null);
  const justDragged = useRef(false);
  const dragging = useRef(false);
  // ---- Swiping between weeks ----
  // The weeks either side sit just off screen in a strip that follows the finger. Letting go
  // either slides on to the next week or springs back.
  const strip = useRef<HTMLDivElement | null>(null);
  const swipe = useRef<{ x: number; y: number; axis: "x" | "y" | null; lastX: number; lastT: number; v: number } | null>(null);
  const [offset, setOffset] = useState(0);
  const [settling, setSettling] = useState(false); // true while the strip animates after letting go
  const settleTimer = useRef<number | undefined>(undefined);
  const weekNow = useRef(week);
  weekNow.current = week;

  // How far the strip moves to show the next week: one week's width plus the gap between them.
  const pageWidth = () => (strip.current?.offsetWidth ?? 382) + PANEL_GAP;
  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const settle = (to: number, then?: () => void) => {
    clearTimeout(settleTimer.current);
    setSettling(true);
    setOffset(to);
    settleTimer.current = window.setTimeout(() => {
      then?.();
      setSettling(false);
      setOffset(0);
    }, SETTLE_MS);
  };

  const goToWeek = (next: number) => {
    const w = Math.min(TOTAL_WEEKS, Math.max(1, next));
    if (w === weekNow.current || settling) return;
    if (reducedMotion()) return setWeek(w);
    settle(w > weekNow.current ? -pageWidth() : pageWidth(), () => setWeek(w));
  };
  useEffect(() => () => clearTimeout(settleTimer.current), []);

  // Remember which week was open while moving between tabs.
  useEffect(() => {
    const saved = Number(sessionStorage.getItem(WEEK_KEY));
    if (saved >= 1 && saved <= TOTAL_WEEKS) setWeek(saved);
  }, []);
  useEffect(() => {
    sessionStorage.setItem(WEEK_KEY, String(week));
  }, [week]);

  const editable = week === current || week === current + 1;
  const days = daysOfWeek(week, sessions, gyms);
  const counts = weekCounts(week, sessions, gyms);

  const tilesFor = (d: (typeof days)[number]): Tile[] => [
    ...d.runs.map((s) => ({
      id: s.id,
      kind: "run" as const,
      date: d.date,
      title: ticketTitle(s),
      look: lookOf(s),
      right: s.slot === "race" ? "5K" : (
        <>
          {minutes(s)}
          <span style={{ fontSize: 12, marginLeft: 2 }}>min</span>
        </>
      ),
      done: s.status === "done",
      manual: s.source === "manual",
    })),
    ...d.gyms.map((g) => ({ id: g.id, kind: "gym" as const, date: d.date, title: g.name, look: LOOKS.gym, right: "Gym", done: g.done, manual: false })),
  ];

  // ---- Drag and drop ----

  const dayAt = useCallback((y: number): string | null => {
    for (const [date, el] of Object.entries(dayRefs.current)) {
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (y >= r.top && y < r.bottom) return date;
    }
    return null;
  }, []);

  const cancelPress = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>, tile: Tile) => {
    if (!editable || tile.done) return;
    const el = e.currentTarget;
    const x = e.clientX;
    const y = e.clientY;
    cancelPress();
    press.current = {
      x,
      y,
      tile,
      el,
      timer: window.setTimeout(() => {
        const r = el.getBoundingClientRect();
        navigator.vibrate?.(10);
        dragging.current = true;
        setDrag({ tile, x, y, offsetY: y - r.top, left: r.left, width: r.width, target: tile.date });
        press.current = null;
      }, 320),
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = press.current;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) cancelPress();
  };

  // Listeners for the whole time the page is open. On iPhone they have to be in place before the
  // finger goes down: Safari won't let a listener added mid-gesture stop the page scrolling.
  const moves = useRef({ moveSession, moveGym });
  moves.current = { moveSession, moveGym };
  const latest = useRef<Drag | null>(null);
  latest.current = drag;
  useEffect(() => {
    dragging.current = drag !== null;
    document.body.classList.toggle("dragging", drag !== null);
  }, [drag]);
  useEffect(() => {
    const follow = (x: number, y: number) => setDrag((d) => (d ? { ...d, x, y, target: dayAt(y) } : d));
    const end = () => {
      if (!dragging.current) return;
      dragging.current = false;
      const d = latest.current;
      setDrag(null);
      if (d?.target && d.target !== d.tile.date) {
        if (d.tile.kind === "run") moves.current.moveSession(d.tile.id, d.target);
        else moves.current.moveGym(d.tile.id, d.target);
      }
      justDragged.current = true;
      setTimeout(() => (justDragged.current = false), 50);
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (dragging.current) {
        e.preventDefault(); // hold the page still while a workout is being moved
        if (t) follow(t.clientX, t.clientY);
        return;
      }
      // Swiping between weeks: once the finger is clearly moving sideways, the strip follows it.
      const s = swipe.current;
      if (!s || !t || e.touches.length > 1) return;
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (!s.axis) {
        if (Math.hypot(dx, dy) < SWIPE_LOCK) return;
        s.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      }
      if (s.axis !== "x") return;
      e.preventDefault(); // no scrolling up and down mid-swipe
      const now = e.timeStamp;
      if (now > s.lastT) s.v = (t.clientX - s.lastX) / (now - s.lastT);
      s.lastX = t.clientX;
      s.lastT = now;
      // There's no week before 1 or after 16, so the strip only gives a little there.
      const edge = (dx > 0 && weekNow.current === 1) || (dx < 0 && weekNow.current === TOTAL_WEEKS);
      setOffset(edge ? dx * 0.3 : dx);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (dragging.current && e.pointerType !== "touch") follow(e.clientX, e.clientY);
    };
    // Touch drags end on touchend; Safari can send pointercancel mid-drag, which must not drop the workout.
    const onPointerEnd = (e: PointerEvent) => {
      if (e.pointerType !== "touch") end();
    };
    document.addEventListener("touchmove", onTouchMove, { passive: false });
    document.addEventListener("touchend", end);
    document.addEventListener("touchcancel", end);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
    return () => {
      document.body.classList.remove("dragging");
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("touchend", end);
      document.removeEventListener("touchcancel", end);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
    };
  }, [dayAt]);

  const open = (tile: Tile) => {
    if (justDragged.current || drag) return;
    router.push(tile.kind === "run" ? `/session/${tile.id}` : `/gym/${tile.id}`);
  };

  const titleOf = (w: number) => (w === current ? "This week" : w === current + 1 ? "Next week" : w === current - 1 ? "Last week" : `Week ${w}`);
  // When the heading already says "Week 5", the line under it gives only the dates.
  const lineOf = (w: number) => (titleOf(w) === `Week ${w}` ? formatRange(weekStart(w), weekEnd(w)) : `Week ${w} · ${formatRange(weekStart(w), weekEnd(w))}`);

  // Swipe left or right anywhere on the page to change week. A held workout being dragged doesn't count.
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    swipe.current = e.touches.length === 1 && !adding && !settling ? { x: t.clientX, y: t.clientY, axis: null, lastX: t.clientX, lastT: e.timeStamp, v: 0 } : null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = swipe.current;
    swipe.current = null;
    const t = e.changedTouches[0];
    if (!s || s.axis !== "x" || !t) return;
    if (dragging.current || drag) return setOffset(0);
    // A swipe doesn't also open the workout it started on.
    justDragged.current = true;
    setTimeout(() => (justDragged.current = false), 50);
    const dx = t.clientX - s.x;
    const w = pageWidth();
    const next = week + (dx < 0 ? 1 : -1);
    const far = Math.abs(dx) > w * 0.25;
    const flick = Math.abs(dx) > 30 && Math.abs(s.v) > 0.4 && Math.sign(s.v) === Math.sign(dx);
    if ((far || flick) && next >= 1 && next <= TOTAL_WEEKS) {
      if (reducedMotion()) {
        setOffset(0);
        setWeek(next);
      } else settle(dx < 0 ? -w : w, () => setWeek(next));
    } else if (reducedMotion()) setOffset(0);
    else settle(0);
  };

  // One week: its heading, phase line and days. The weeks either side are drawn the same way
  // so they can be seen sliding in, but only the open week can be tapped or dragged.
  const weekPanel = (w: number, live: boolean) => {
    const wDays = live ? days : daysOfWeek(w, sessions, gyms);
    const wCounts = live ? counts : weekCounts(w, sessions, gyms);
    const wEditable = w === current || w === current + 1;
    return (
      <>
        <div style={{ height: 44, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4 }}>
          <span style={{ fontSize: 26, fontWeight: "var(--display-weight)", letterSpacing: "-0.04em" }}>{titleOf(w)}</span>
          <span style={{ fontSize: 13, color: GREY }}>{lineOf(w)}</span>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600, marginTop: 20 }}>
          <span>{PHASE_LABEL[phaseOf(w)]}</span>
          <span style={{ color: GREY, fontWeight: 500 }}>
            {w > current ? `about ${WEEKS[w - 1].approx_km}km` : `${formatKm(weekKm(w, activities))}km`}&nbsp;&nbsp;•&nbsp;&nbsp;{wCounts.done} / {wCounts.total}
          </span>
        </div>

        <div style={{ position: "relative", display: "flex", flexDirection: "column", marginTop: 14 }}>
          {wDays.map((d) => {
            const tiles = tilesFor(d);
            const isToday = d.date === today;
            const isTarget = live && drag && drag.target === d.date && drag.target !== drag.tile.date;
            return (
              <div key={d.date} ref={live ? (el) => void (dayRefs.current[d.date] = el) : undefined} style={{ display: "flex", gap: 10, padding: "8px 0", borderTop: `1px solid ${DIVIDER}` }}>
                <div style={{ width: 40, flexShrink: 0, display: "flex", flexDirection: "column", gap: 2, paddingTop: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: isToday ? 700 : 500 }}>{dayName(d.date)}</span>
                  <span style={{ fontSize: 12, color: GREY }}>{dayOfMonth(d.date)}</span>
                </div>
                <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                  {tiles.map((t) =>
                    live ? (
                      // The tile being moved stays on the page as a dashed gap: on iPhone, removing the
                      // element under the finger would cut off the rest of the drag.
                      <TileView
                        key={t.id}
                        tile={t}
                        isToday={isToday}
                        movable={wEditable && !t.done}
                        ghost={drag?.tile.id === t.id}
                        onPointerDown={(e) => onPointerDown(e, t)}
                        onPointerMove={onPointerMove}
                        onPointerUp={cancelPress}
                        onClick={() => open(t)}
                      />
                    ) : (
                      <TileView key={t.id} tile={t} isToday={isToday} movable={wEditable && !t.done} />
                    ),
                  )}
                  {isTarget && drag && (
                    <div
                      style={{
                        height: 52,
                        borderRadius: 16,
                        border: `1.5px dashed ${drag.tile.look.color}`,
                        background: `color-mix(in srgb, ${drag.tile.look.color} 8%, transparent)`,
                        display: "flex",
                        alignItems: "center",
                        padding: "0 16px",
                        fontSize: 14,
                        fontWeight: 500,
                        color: drag.tile.look.color,
                      }}
                    >
                      Drop on {dayName(d.date)}
                    </div>
                  )}
                  {!tiles.length && !isTarget && wEditable && d.date >= today && (
                    <button
                      type="button"
                      aria-label="Add a workout"
                      tabIndex={live ? undefined : -1}
                      onClick={live ? () => setAdding(d.date) : undefined}
                      style={{ display: "flex", alignItems: "center", gap: 8, height: 52, padding: "0 16px", borderRadius: 16, border: "1.5px dashed rgba(14, 42, 44, 0.2)", background: "transparent", color: GREY, fontSize: 14 }}
                    >
                      <PlusIcon /> Add
                    </button>
                  )}
                  {!tiles.length && !isTarget && !(wEditable && d.date >= today) && <div style={{ height: 52 }} />}
                </div>
              </div>
            );
          })}
          <div style={{ borderTop: `1px solid ${DIVIDER}` }} />
        </div>
      </>
    );
  };
  const firstOpenDay = days.find((d) => d.date >= today)?.date ?? days[0].date;
  const chevron = { position: "absolute", top: 0, zIndex: 1, width: 44, height: 44, border: 0, background: "transparent", color: INK, display: "flex", alignItems: "center", justifyContent: "center" } as const;

  return (
    // The top bar and switch come from the Plan layout. This wrapper adds no box; it only listens for swipes.
    <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd} style={{ display: "contents" }}>

      {/* The strip reaches the screen edges so a week can slide all the way off. */}
      <div style={{ position: "relative", margin: "20px -24px 0", padding: "0 24px", overflow: "clip" }}>
        <button type="button" aria-label="Previous week" disabled={week === 1} onClick={() => goToWeek(week - 1)} style={{ ...chevron, left: 12, opacity: week === 1 ? 0.25 : 1 }}>
          <ChevronLeft />
        </button>
        <button type="button" aria-label="Next week" disabled={week === TOTAL_WEEKS} onClick={() => goToWeek(week + 1)} style={{ ...chevron, right: 12, opacity: week === TOTAL_WEEKS ? 0.25 : 1 }}>
          <ChevronRight />
        </button>
        <div
          ref={strip}
          style={{
            position: "relative",
            transform: `translate3d(${offset}px, 0, 0)`,
            transition: settling ? `transform ${SETTLE_MS}ms cubic-bezier(0.2, 0.9, 0.3, 1)` : "none",
            willChange: "transform",
          }}
        >
          {weekPanel(week, true)}
          {week > 1 && (
            <div aria-hidden="true" inert style={{ position: "absolute", top: 0, left: 0, width: "100%", transform: `translateX(calc(-100% - ${PANEL_GAP}px))` }}>
              {weekPanel(week - 1, false)}
            </div>
          )}
          {week < TOTAL_WEEKS && (
            <div aria-hidden="true" inert style={{ position: "absolute", top: 0, left: 0, width: "100%", transform: `translateX(calc(100% + ${PANEL_GAP}px))` }}>
              {weekPanel(week + 1, false)}
            </div>
          )}
        </div>
      </div>

      {editable ? (
        <button
          type="button"
          onClick={() => setAdding(firstOpenDay)}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, height: 48, marginTop: 14, borderRadius: 16, border: "1.5px dashed rgba(14, 42, 44, 0.2)", background: "transparent", color: INK, fontSize: 14, fontWeight: 500 }}
        >
          <PlusIcon /> Add a workout
        </button>
      ) : (
        <p style={{ margin: "14px 0 0", fontSize: 13, color: GREY }}>
          {week < current ? "Past weeks can’t be changed." : "This week may still change as the plan adapts, so it can’t be edited yet."}
        </p>
      )}

      {drag && (
        <div style={{ position: "fixed", left: drag.left, width: drag.width, top: drag.y - drag.offsetY, zIndex: 40, pointerEvents: "none" }}>
          <TileView tile={drag.tile} isToday={drag.tile.date === today} movable lifted />
        </div>
      )}

      {adding && <AddSheet days={days.map((d) => d.date)} today={today} initialDate={adding} onClose={() => setAdding(null)} />}
    </div>
  );
}

function TileView({
  tile,
  isToday,
  movable,
  lifted,
  ghost,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onClick,
}: {
  tile: Tile;
  isToday: boolean;
  movable: boolean;
  lifted?: boolean;
  ghost?: boolean;
  onPointerDown?: (e: React.PointerEvent<HTMLElement>) => void;
  onPointerMove?: (e: React.PointerEvent) => void;
  onPointerUp?: () => void;
  onClick?: () => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-roledescription={movable ? "draggable" : undefined}
      aria-label={movable ? `${tile.title}, hold to move` : tile.title}
      className={ghost ? "no-callout ghost" : lifted ? "no-callout" : "no-callout press"}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={ghost ? undefined : onPointerUp}
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick?.()}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        height: 52,
        padding: "0 10px 0 16px",
        borderRadius: 16,
        background: ghost ? "transparent" : tile.look.tint,
        border: ghost ? "1.5px dashed rgba(14, 42, 44, 0.25)" : undefined,
        color: INK,
        opacity: tile.done ? 0.5 : 1,
        cursor: "pointer",
        touchAction: "pan-y",
        transform: lifted ? "rotate(-1.5deg) scale(1.03)" : undefined,
        boxShadow: lifted ? "0 14px 30px rgba(14, 42, 44, 0.18)" : undefined,
      }}
    >
      <span style={{ flex: 1, minWidth: 0, display: "flex" }}>
        <span
          style={{
            fontSize: 19,
            fontWeight: "var(--name-weight)",
            letterSpacing: "-0.03em",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            textDecorationLine: tile.done ? "line-through" : "none",
            textDecorationThickness: "1.5px",
          }}
        >
          {tile.title}
        </span>
      </span>
      <span style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
        {tile.manual && <span style={{ fontSize: 11, fontWeight: 600, padding: "2px 7px", borderRadius: 999, border: "1.2px solid rgba(14, 42, 44, 0.4)" }}>Manual</span>}
        {isToday && !tile.done && (
          <Pill bg={tile.look.color} color={tile.look.pillText}>
            Today
          </Pill>
        )}
        <span style={{ fontSize: 17, fontWeight: 500, letterSpacing: "-0.03em" }}>{tile.right}</span>
      </span>
      <span style={{ width: 24, display: "flex", justifyContent: "center", color: movable ? "rgba(14, 42, 44, 0.45)" : "rgba(14, 42, 44, 0)" }}>
        <GripIcon />
      </span>
    </div>
  );
}

