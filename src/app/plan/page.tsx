"use client";
// Plan tab, week view. This week and next can be changed: hold and drag to move, or add a workout.
// Past weeks and weeks after next are read-only (the adaptive rules may rewrite them).
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AddSheet } from "@/components/AddSheet";
import { AddTile, Button, ChevronLeft, ChevronRight, GripIcon, PlusIcon, RowText, RowTick, TILE, TYPE, WorkoutRow } from "@/components/ui";
import { dayName, dayOfMonth, formatRange, todayNZ } from "@/lib/dates";
import { km as formatKm } from "@/lib/format";
import { PHASE_LABEL, TOTAL_WEEKS, WEEKS, phaseOf, weekEnd, weekOf, weekStart } from "@/lib/plan";
import { CONTROL_LINE, GREY, INK, LOOKS, gymTileOf, inkAlpha, lookOf, minutes, tileOf, title, type TileName } from "@/lib/session";
import { PLAN_TAPPED, keepPlanWeek, takePlanWeek } from "@/lib/planWeek";
import { useStore } from "@/lib/store";
import { daysOfWeek, weekCounts, weekKm } from "@/lib/week";

const AWAY_MS = 3_600_000; // back in the app after this long counts as opening Plan again
// Swiping between weeks.
const PANEL_GAP = 48; // space between one week and the next as they slide
const SETTLE_MS = 260; // how long the week takes to finish sliding after letting go
const SWIPE_LOCK = 10; // px the finger moves before deciding between a swipe and a scroll

interface Tile {
  id: string;
  kind: "run" | "gym";
  date: string;
  title: string;
  image: TileName;
  color: string;
  sub: string;
  done: boolean;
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

  // Plan opens on the current week, except when going back from a workout opened in another one (planWeek.ts).
  useLayoutEffect(() => {
    const back = takePlanWeek();
    if (back) setWeek(back);
  }, []);
  // Tapping the Plan tab again, or coming back to the app after a while, returns to the current week too.
  const goHome = useRef(() => {});
  goHome.current = () => {
    const now = weekOf(todayNZ());
    if (Math.abs(now - weekNow.current) === 1) goToWeek(now);
    else setWeek(now);
  };
  useEffect(() => {
    let left = 0;
    const tapped = () => goHome.current();
    const seen = () => {
      if (document.visibilityState === "hidden") left = Date.now();
      else if (left && Date.now() - left > AWAY_MS) goHome.current();
    };
    window.addEventListener(PLAN_TAPPED, tapped);
    document.addEventListener("visibilitychange", seen);
    return () => {
      window.removeEventListener(PLAN_TAPPED, tapped);
      document.removeEventListener("visibilitychange", seen);
    };
  }, []);

  const editable = week === current || week === current + 1;
  const days = daysOfWeek(week, sessions, gyms);
  const counts = weekCounts(week, sessions, gyms);

  const tilesFor = (d: (typeof days)[number]): Tile[] => [
    ...d.runs.map((s) => ({
      id: s.id,
      kind: "run" as const,
      date: d.date,
      title: title(s),
      image: tileOf(s),
      color: lookOf(s).color,
      sub: `${s.slot === "race" ? "5K" : `${minutes(s)}min`}${s.source === "manual" ? " · Manual" : ""}`,
      done: s.status === "done",
    })),
    ...d.gyms.map((g) => ({ id: g.id, kind: "gym" as const, date: d.date, title: g.name, image: gymTileOf(g.name), color: LOOKS.gym.color, sub: "Gym", done: g.done })),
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
    keepPlanWeek(week);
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
        <div style={{ height: 48, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4 }}>
          <span style={TYPE.h20}>{titleOf(w)}</span>
          <span style={{ ...TYPE.small, color: GREY }}>{lineOf(w)}</span>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", ...TYPE.smallMedium, marginTop: 24 }}>
          <span>{PHASE_LABEL[phaseOf(w)]}</span>
          <span style={{ color: GREY, fontWeight: 400 }}>
            {w > current ? `about ${WEEKS[w - 1].approx_km}km` : `${formatKm(weekKm(w, activities))}km`}&nbsp;&nbsp;•&nbsp;&nbsp;{wCounts.done} / {wCounts.total}
          </span>
        </div>

        <div style={{ position: "relative", display: "flex", flexDirection: "column", marginTop: 14 }}>
          {wDays.map((d) => {
            const tiles = tilesFor(d);
            const isToday = d.date === today;
            const label = `${isToday ? "Today · " : ""}${dayName(d.date)} ${dayOfMonth(d.date)}`;
            const isTarget = live && drag && drag.target === d.date && drag.target !== drag.tile.date;
            // Weeks that can't be changed list only their workouts. In the others every day has a row, to add to or drop on.
            if (!tiles.length && !wEditable) return null;
            return (
              <div key={d.date} ref={live ? (el) => void (dayRefs.current[d.date] = el) : undefined} style={{ display: "flex", flexDirection: "column", gap: 16, padding: "8px 0" }}>
                {tiles.map((t) =>
                  live ? (
                    // The workout being moved stays on the page as a dashed gap: on iPhone, removing the
                    // element under the finger would cut off the rest of the drag.
                    <TileView
                      key={t.id}
                      tile={t}
                      day={label}
                      isToday={isToday}
                      movable={wEditable && !t.done}
                      ghost={drag?.tile.id === t.id}
                      onPointerDown={(e) => onPointerDown(e, t)}
                      onPointerMove={onPointerMove}
                      onPointerUp={cancelPress}
                      onClick={() => open(t)}
                    />
                  ) : (
                    <TileView key={t.id} tile={t} day={label} isToday={isToday} movable={wEditable && !t.done} />
                  ),
                )}
                {isTarget && drag && (
                  <div
                    style={{
                      display: "flex",
                      height: TILE,
                      padding: "0 16px",
                      borderRadius: 4,
                      border: `1px dashed ${drag.tile.color}`,
                      background: `color-mix(in srgb, ${drag.tile.color} 8%, transparent)`,
                    }}
                  >
                    <RowText over={label} title={`Drop on ${dayName(d.date)}`} quiet />
                  </div>
                )}
                {!tiles.length && !isTarget && d.date >= today && (
                  <button
                    type="button"
                    aria-label={`Add a workout on ${label}`}
                    tabIndex={live ? undefined : -1}
                    onClick={live ? () => setAdding(d.date) : undefined}
                    className="press"
                    style={{ display: "flex", alignItems: "center", gap: 16, minHeight: TILE, padding: 0, border: 0, background: "transparent", textAlign: "left" }}
                  >
                    <AddTile />
                    <RowText over={label} strong={isToday} title="Add" quiet />
                  </button>
                )}
                {!tiles.length && !isTarget && d.date < today && (
                  // A day that's gone with nothing on it: nothing to add, but a workout can still be dropped here.
                  <div style={{ display: "flex", alignItems: "center", gap: 16, height: TILE, opacity: 0.5 }}>
                    <span aria-hidden="true" style={{ width: TILE, height: TILE, flexShrink: 0, borderRadius: 4, border: `1px dashed ${CONTROL_LINE}` }} />
                    <span style={{ ...TYPE.small, color: GREY }}>{label}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </>
    );
  };
  const firstOpenDay = days.find((d) => d.date >= today)?.date ?? days[0].date;
  const chevron = { position: "absolute", top: 0, zIndex: 1, width: 48, height: 48, border: 0, background: "transparent", color: INK, display: "flex", alignItems: "center", justifyContent: "center" } as const;

  return (
    // The top bar and switch come from the Plan layout. This wrapper adds no box; it only listens for swipes.
    <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd} style={{ display: "contents" }}>

      {/* The strip reaches the screen edges so a week can slide all the way off. */}
      <div style={{ position: "relative", marginTop: 12, padding: "0 24px", overflow: "clip" }}>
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

      <div style={{ padding: "24px 24px 48px" }}>
        {editable ? (
          <Button kind="outline" onClick={() => setAdding(firstOpenDay)}>
            <PlusIcon /> Add a workout
          </Button>
        ) : (
          <p style={{ margin: 0, ...TYPE.small, color: GREY }}>
            {week < current ? "Past weeks can’t be changed." : "This week may still change as the plan adapts, so it can’t be edited yet."}
          </p>
        )}
      </div>

      {drag && (
        // 4px bigger all round than the row it lifts from, for its white edge.
        <div style={{ position: "fixed", left: drag.left - 4, width: drag.width + 8, top: drag.y - drag.offsetY - 4, zIndex: 40, pointerEvents: "none" }}>
          <TileView tile={drag.tile} day={`${drag.tile.date === today ? "Today · " : ""}${dayName(drag.tile.date)} ${dayOfMonth(drag.tile.date)}`} isToday={drag.tile.date === today} movable lifted />
        </div>
      )}

      {adding && <AddSheet days={days.map((d) => d.date)} today={today} initialDate={adding} onClose={() => setAdding(null)} />}
    </div>
  );
}

function TileView({
  tile,
  day,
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
  day: string;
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
    <WorkoutRow
      tile={tile.image}
      over={day}
      strong={isToday}
      title={tile.title}
      sub={tile.sub}
      done={tile.done}
      after={
        tile.done ? (
          <RowTick />
        ) : (
          movable && (
            <span style={{ flexShrink: 0, display: "flex", color: inkAlpha(0.45) }}>
              <GripIcon />
            </span>
          )
        )
      }
      role="button"
      tabIndex={0}
      aria-roledescription={movable ? "draggable" : undefined}
      aria-label={`${day}, ${tile.title}, ${tile.sub}${tile.done ? ", done" : ""}${movable ? ", hold to move" : ""}`}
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
        cursor: "pointer",
        touchAction: "pan-y",
        ...(ghost && { borderRadius: 4, outline: `1px dashed ${inkAlpha(0.2)}`, outlineOffset: -1 }),
        ...(lifted && { padding: 4, borderRadius: 8, background: "#FFFFFF", transform: "rotate(-1.5deg)", boxShadow: `0 14px 30px ${inkAlpha(0.18)}` }),
      }}
    />
  );
}
