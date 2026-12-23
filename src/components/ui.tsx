"use client";
// Small shared pieces, styled to match designs/screens.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { GREY, INK, LOOKS, ticks as buildTicks, type Look, CHIP_BG, FIELD_BG, GREY_2, inkAlpha } from "@/lib/session";
import type { PlannedSession } from "@/lib/types";

export function CheckIcon({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export function ChevronLeft({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}

export function ChevronRight() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

export function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function GripIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
      <circle cx="9" cy="6" r="1.6" />
      <circle cx="15" cy="6" r="1.6" />
      <circle cx="9" cy="12" r="1.6" />
      <circle cx="15" cy="12" r="1.6" />
      <circle cx="9" cy="18" r="1.6" />
      <circle cx="15" cy="18" r="1.6" />
    </svg>
  );
}

export function CogIcon({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  );
}

/** Thickness of the tick circle's ring, in px. */
const TICK_RING = 1.8;

/** The round tick beside a headline. Filled in the session colour once done. */
export function TickButton({
  done,
  color,
  onClick,
  label,
  style,
}: {
  done: boolean;
  color: string;
  onClick: () => void;
  label: string;
  style?: CSSProperties;
}) {
  // Once done, the tick is the colour pills use on that session colour: white on threshold's dark blue, gym and race, dark on the rest.
  const onColor = Object.values(LOOKS).find((l) => l.color === color)?.pillText ?? INK;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={done}
      aria-label={done ? `${label} done, tap to undo` : `Mark ${label} as complete`}
      style={{
        width: 52,
        height: 52,
        flexShrink: 0,
        position: "relative",
        padding: 0,
        borderRadius: 26,
        border: 0,
        background: done ? color : "#FFFFFF",
        color: done ? onColor : INK,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        transition: "background 0.15s",
        ...style,
      }}
    >
      {/* The ring is drawn as an SVG stroke, not a CSS border: browsers round borders to whole screen pixels, so 1.8px would show as 1.5px. */}
      <svg viewBox="0 0 52 52" width="52" height="52" aria-hidden="true" style={{ position: "absolute", inset: 0 }}>
        <circle cx="26" cy="26" r={26 - TICK_RING / 2} fill="none" strokeWidth={TICK_RING} style={{ stroke: done ? color : INK, transition: "stroke 0.15s" }} />
      </svg>
      <CheckIcon />
    </button>
  );
}

export function Pill({ children, bg, color, style }: { children: ReactNode; bg: string; color: string; style?: CSSProperties }) {
  return (
    <span style={{ fontSize: 12, fontWeight: 600, padding: "4px 10px", borderRadius: 999, background: bg, color, whiteSpace: "nowrap", ...style }}>
      {children}
    </span>
  );
}

/** A big number with its unit small: "48min", "5:24/km". Every number at 22px or bigger goes through this, so they're all Inter at 500. */
export function BigNumber({
  value,
  unit,
  size,
  spacing = "-0.045em",
  lineHeight = 1,
  unitSize = 13,
  unitSpacing = 0,
  unitGap = 2,
  style,
}: {
  value: ReactNode;
  unit?: string;
  size: number;
  spacing?: string;
  lineHeight?: number;
  unitSize?: number;
  unitSpacing?: number | string;
  unitGap?: number;
  style?: CSSProperties;
}) {
  return (
    <span className="num" style={{ display: "block", fontSize: size, lineHeight, fontWeight: "var(--display-weight)", letterSpacing: spacing, whiteSpace: "nowrap", ...style }}>
      {value}
      {unit && <span style={{ fontSize: unitSize, letterSpacing: unitSpacing, marginLeft: unitGap }}>{unit}</span>}
    </span>
  );
}

/** The workout's headline on Home and its details: "5×600m", as big as fits. */
export function HeroNumber({ value, unit }: { value: string; unit: string }) {
  return (
    <h2 style={{ margin: 0 }}>
      <BigNumber value={value} unit={unit} size={value.length >= 6 ? 70 : 84} lineHeight={0.95} spacing="-0.065em" unitSize={24} unitSpacing="-0.02em" unitGap={4} />
    </h2>
  );
}

/** Words at 22px or bigger with numbers in them ("22:58 for 5km.", "Week 5"): the numbers are Inter, the words stay Inter Tight. */
export function Numbers({ children }: { children: string }) {
  return children.split(/(\d[\d:.,×–/]*)/).map((part, i) =>
    i % 2 ? (
      <span key={i} className="num">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

/** The size and shape of a week row, for the gaps and boxes that stand in for one. */
export const ROW = { height: 52, borderRadius: 14, gap: 4, padding: "0 16px" } as const;

/**
 * A workout in a week: the one row Home and Plan share, so they always look the same.
 * Each screen adds its own extras: Home the day (before) and the gym note; Plan the Manual tag and the drag handle (after).
 */
export function WorkoutRow({
  look,
  title,
  done,
  right,
  before,
  note,
  noteDone,
  tag,
  pill,
  after,
  valueWidth,
  href,
  style,
  ...rest
}: {
  look: Look;
  title: string;
  done: boolean;
  /** Minutes, or a short word ("Gym", "5K"). */
  right: number | string;
  before?: ReactNode;
  note?: string;
  noteDone?: boolean;
  tag?: ReactNode;
  pill?: string | null;
  after?: ReactNode;
  /** Room kept for the value, so pills line up down the list. */
  valueWidth?: number;
  href?: string;
} & Omit<HTMLAttributes<HTMLElement>, "title">) {
  const strike: CSSProperties = { textDecorationLine: done ? "line-through" : "none", textDecorationThickness: "1.5px" };
  const clip: CSSProperties = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 };
  const body = (
    <>
      <span style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "baseline", gap: 10 }}>
        {before}
        <span style={{ ...clip, ...strike, flexShrink: note ? 0 : 1, fontSize: 20, fontWeight: "var(--name-weight)", letterSpacing: "-0.02em" }}>{title}</span>
        {note && <span style={{ ...clip, marginLeft: -5, fontSize: 12, fontWeight: 500, opacity: 0.75, textDecoration: noteDone ? "line-through" : undefined }}>{note}</span>}
      </span>
      <span style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
        {tag}
        {pill && (
          <Pill bg={look.color} color={look.pillText}>
            {pill}
          </Pill>
        )}
        <span style={{ minWidth: valueWidth, textAlign: "right", fontSize: typeof right === "number" ? 20 : 14, fontWeight: "var(--name-weight)", letterSpacing: "-0.02em" }}>
          {right}
          {typeof right === "number" && <span style={{ fontSize: 12, marginLeft: 2 }}>min</span>}
        </span>
      </span>
      {after}
    </>
  );
  const box: CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 10,
    height: ROW.height,
    padding: ROW.padding,
    borderRadius: ROW.borderRadius,
    background: look.tint,
    color: INK,
    opacity: done ? 0.5 : 1,
    ...style,
  };
  return href ? (
    <Link href={href} {...rest} style={box}>
      {body}
    </Link>
  ) : (
    <div {...rest} style={box}>
      {body}
    </div>
  );
}

/** The session from start to finish as thin ticks. */
export function SessionScale({ session, marginTop = 24, animate = true }: { session: PlannedSession; marginTop?: number; animate?: boolean }) {
  const { ticks, height, label } = buildTicks(session);
  const step = 342 / ticks.length;
  return (
    <svg viewBox={`0 0 342 ${height}`} width="100%" role="img" aria-label={`Session from start to finish: ${label}`} style={{ display: "block", marginTop }}>
      {ticks.map((t, i) => (
        <rect
          key={i}
          className={animate ? "tick" : undefined}
          x={(i * step + (step - t.w) / 2).toFixed(2)}
          y={height === 20 ? 0 : t.y}
          width={t.w}
          height={height === 20 ? 20 : t.h}
          style={{ fill: t.fill, ...(animate ? { animationDelay: `${((i / ticks.length) * 0.7).toFixed(2)}s` } : {}) }}
        />
      ))}
    </svg>
  );
}

/** Week / 16 week overview style switch. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  height = 36,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  height?: number;
}) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div style={{ position: "relative", display: "flex", padding: 3, borderRadius: 999, background: FIELD_BG }}>
      {/* The white pill slides to the chosen option. */}
      <span
        aria-hidden="true"
        className="seg-pill"
        style={{
          position: "absolute",
          top: 3,
          bottom: 3,
          left: 3,
          width: `calc((100% - 6px) / ${options.length})`,
          borderRadius: 999,
          background: "#FFFFFF",
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            style={{
              position: "relative",
              flex: 1,
              height,
              border: 0,
              borderRadius: 999,
              background: "transparent",
              color: on ? INK : GREY,
              fontSize: 13,
              fontWeight: on ? 600 : 500,
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * The top of every screen (Home design of 22 Dec 2026): her initials in a grey circle, or a round back button
 * in the same grey, on the left, and the settings cog on the right (left off on Settings itself).
 */
export function AppHeader({ onBack, cog = true }: { onBack?: () => void; cog?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 40, pointerEvents: "none" }}>
      {onBack ? (
        <button type="button" onClick={onBack} aria-label="Back" className="press" style={{ ...CIRCLE, color: INK, pointerEvents: "auto" }}>
          <ChevronLeft size={22} />
        </button>
      ) : (
        <span aria-hidden="true" style={{ ...CIRCLE, fontSize: 14, fontWeight: 600 }}>
          LT
        </span>
      )}
      {cog && (
        <Link href="/settings" aria-label="Settings" className="press" style={{ width: 40, height: 40, marginRight: -8, display: "flex", alignItems: "center", justifyContent: "center", color: INK, pointerEvents: "auto" }}>
          <CogIcon size={24} />
        </Link>
      )}
    </div>
  );
}

const CIRCLE: CSSProperties = {
  width: 40,
  height: 40,
  borderRadius: 20,
  border: 0,
  padding: 0,
  background: CHIP_BG,
  color: GREY,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
};

/** Holds the header's room at the top of a screen. The header itself is drawn once, by the Shell, so it never redraws between screens. */
export function HeaderSpace() {
  return <div aria-hidden="true" style={{ height: 40, flexShrink: 0 }} />;
}

/** A screen's big heading ("Today", "Plan", "Wed 30 Dec"), under the header, with an optional grey note on the right. */
export function PageTitle({ children, right, style }: { children: ReactNode; right?: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, marginTop: 16, ...style }}>
      <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.1, fontWeight: 600, letterSpacing: "-0.035em" }}>{typeof children === "string" ? <Numbers>{children}</Numbers> : children}</h1>
      {right && <span style={{ fontSize: 13, fontWeight: 500, color: GREY, whiteSpace: "nowrap" }}>{right}</span>}
    </div>
  );
}

const TABS = [
  {
    href: "/",
    label: "Home",
    icon: (on: boolean) => (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth={on ? 2 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" />
      </svg>
    ),
  },
  {
    href: "/plan",
    label: "Plan",
    icon: (on: boolean) => (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth={on ? 2 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="4" y="5.5" width="16" height="14.5" rx="2.5" />
        <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
      </svg>
    ),
  },
  {
    href: "/activities",
    label: "Activities",
    icon: (on: boolean) => (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth={on ? 2 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 12.5h4l2.5-6 5 12 2.5-6H21" />
      </svg>
    ),
  },
  {
    href: "/progress",
    label: "Progress",
    icon: (on: boolean) => (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth={on ? 2 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 19h16M5 15l4.5-4.5 3.5 3 6-6.5M15 7h4v4" />
      </svg>
    ),
  },
];

/** onTap runs when a tab for another screen is tapped, so the shell can show that screen's grey boxes at once. */
export function TabBar({ onTap }: { onTap?: (href: string) => void }) {
  const path = usePathname();
  const current = path === "/" ? "/" : TABS.find((t) => t.href !== "/" && path.startsWith(t.href))?.href;
  // The tapped tab lights up at once, before its screen has arrived.
  const [tapped, setTapped] = useState<string | null>(null);
  useEffect(() => setTapped(null), [path]);
  const active = tapped ?? current;
  return (
    <nav
      aria-label="Main"
      style={{
        position: "fixed",
        left: "50%",
        // translate3d and willChange give the bar its own layer, so Safari doesn't redraw (and flicker) its blur when the page behind changes.
        transform: "translate3d(-50%, 0, 0)",
        willChange: "transform",
        width: "calc(min(100vw, 430px) - 40px)",
        bottom: "max(22px, env(safe-area-inset-bottom))",
        zIndex: 20,
        display: "grid",
        gridTemplateColumns: `repeat(${TABS.length}, minmax(0, 1fr))`,
        padding: "6px 8px",
        borderRadius: 28,
        background: "rgba(255, 255, 255, 0.7)",
        WebkitBackdropFilter: "blur(20px) saturate(180%)",
        backdropFilter: "blur(20px) saturate(180%)",
        border: `1px solid ${inkAlpha(0.08)}`,
        boxShadow: `0 10px 30px ${inkAlpha(0.12)}`,
      }}
    >
      {TABS.map((t) => {
        const on = t.href === active;
        return (
          <Link
            key={t.href}
            href={t.href}
            onClick={() => {
              if (t.href !== current) setTapped(t.href);
              if (t.href !== path) onTap?.(t.href);
            }}
            aria-current={on ? "page" : undefined}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 3,
              padding: "6px 0",
              color: on ? INK : GREY_2, // solid, so crossing lines in an icon don't show darker
              fontSize: 11,
              fontWeight: on ? 600 : 500,
            }}
          >
            {t.icon(on)}
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 50 }}>
      <div className="fade-in" aria-hidden="true" onClick={onClose} style={{ position: "absolute", inset: 0, background: inkAlpha(0.42) }} />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="sheet-in"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          margin: "0 auto",
          width: "100%",
          maxWidth: 430,
          bottom: 0,
          background: "#FFFFFF",
          borderRadius: "28px 28px 0 0",
          padding: "12px 24px calc(34px + env(safe-area-inset-bottom))",
          display: "flex",
          flexDirection: "column",
          maxHeight: "92dvh",
          overflowY: "auto",
        }}
      >
        <span aria-hidden="true" style={{ alignSelf: "center", width: 40, height: 5, borderRadius: 3, background: inkAlpha(0.15) }} />
        {children}
      </section>
    </div>
  );
}
