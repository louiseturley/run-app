"use client";
// Shared pieces of the look, built from the Figma designs. Text sizes are in TYPE, colours in globals.css (used through src/lib/session.ts).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type InputHTMLAttributes, type PointerEvent, type ReactNode } from "react";
import { AXIS_LINE, CONTROL_LINE, DANGER, DIVIDER, GREY, INK, ROUND, SUBTLE, graph, inkAlpha, type TileName } from "@/lib/session";
import { PLAN_TAPPED, forgetPlanWeek } from "@/lib/planWeek";
import type { PlannedSession } from "@/lib/types";

/** Every text size in the app, named as in Figma. */
export const TYPE = {
  /** The big number: "5×600". Gym names use displayName. */
  display: { fontSize: 80, lineHeight: "80px", fontWeight: 700, letterSpacing: "-5.5px" },
  displayName: { fontSize: 64, lineHeight: "80px", fontWeight: 600, letterSpacing: "-4.4px" },
  displayUnit: { fontSize: 24, lineHeight: "28px", fontWeight: 700, letterSpacing: "-1px" },
  h40: { fontSize: 40, lineHeight: "40px", fontWeight: 500, letterSpacing: "-0.3px" },
  h32: { fontSize: 32, lineHeight: "40px", fontWeight: 500, letterSpacing: "-0.3px" },
  h24: { fontSize: 24, lineHeight: "28px", fontWeight: 500, letterSpacing: "-0.44px" },
  h20: { fontSize: 20, lineHeight: "24px", fontWeight: 500, letterSpacing: "-0.3px" },
  body: { fontSize: 16, lineHeight: "24px", fontWeight: 400 },
  bodyMedium: { fontSize: 16, lineHeight: "24px", fontWeight: 500 },
  small: { fontSize: 14, lineHeight: "20px", fontWeight: 400 },
  smallMedium: { fontSize: 14, lineHeight: "20px", fontWeight: 500 },
  tiny: { fontSize: 12, lineHeight: "16px", fontWeight: 400 },
  tinyMedium: { fontSize: 12, lineHeight: "16px", fontWeight: 500 },
} as const satisfies Record<string, CSSProperties>;

// ---------- Icons ----------

function Icon({ size, stroke, children }: { size: number; stroke: number; children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      {children}
    </svg>
  );
}

export const CheckIcon = ({ size = 22, stroke = 2 }: { size?: number; stroke?: number }) => (
  <Icon size={size} stroke={stroke}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
);
export const ChevronLeft = ({ size = 24 }: { size?: number }) => (
  <Icon size={size} stroke={1.8}>
    <path d="M15 6l-6 6 6 6" />
  </Icon>
);
export const ChevronRight = ({ size = 24 }: { size?: number }) => (
  <Icon size={size} stroke={1.8}>
    <path d="M9 6l6 6-6 6" />
  </Icon>
);
export const ChevronDown = ({ size = 20 }: { size?: number }) => (
  <Icon size={size} stroke={1.6}>
    <path d="M6 9.5l6 6 6-6" />
  </Icon>
);
export const PlusIcon = ({ size = 20, stroke = 1.8 }: { size?: number; stroke?: number }) => (
  <Icon size={size} stroke={stroke}>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);
/** A plus that flattens into a minus when open. */
export const PlusMinusIcon = ({ open }: { open: boolean }) => (
  <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" style={{ flexShrink: 0 }}>
    <path d="M4 10h12" />
    <path className="turn" d="M10 4v12" style={{ transformOrigin: "10px 10px", transform: open ? "scaleY(0)" : undefined, opacity: open ? 0 : 1 }} />
  </svg>
);
export const XIcon = ({ size = 16 }: { size?: number }) => (
  <Icon size={size} stroke={1.8}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icon>
);
export const RefreshIcon = ({ size = 18 }: { size?: number }) => (
  <Icon size={size} stroke={1.8}>
    <path d="M20 11a8 8 0 1 0-2.3 5.7" />
    <path d="M20 5v6h-6" />
  </Icon>
);

export function GripIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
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

// ---------- Layout ----------

/** A full-width part of a screen. Every one but the first has the 4px grey band above it, unless band is false (it carries on from the part above). */
export function Section({ label, first, band = !first, style, children }: { label?: string; first?: boolean; band?: boolean; style?: CSSProperties; children: ReactNode }) {
  return (
    <section
      aria-label={label}
      style={{ display: "flex", flexDirection: "column", padding: first ? "32px 24px 48px" : "48px 24px", borderTop: band ? `4px solid ${SUBTLE}` : 0, ...style }}
    >
      {children}
    </section>
  );
}

/** "This week", "Steps", "Heart rate", with an optional grey note on the right. */
export function Heading({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
      <h2 style={{ margin: 0, ...TYPE.h20 }}>{children}</h2>
      {right && <span style={{ ...TYPE.small, color: GREY, whiteSpace: "nowrap" }}>{right}</span>}
    </div>
  );
}

/** The top of Home and of a workout: "Today" in grey, then what it is, with any second part in grey ("Intervals · Quality A"). */
export function TitleBlock({ over, children, as: Tag = "h1" }: { over: ReactNode; children: ReactNode; as?: "h1" | "h2" }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span style={{ ...TYPE.bodyMedium, color: GREY }}>{over}</span>
      <Tag style={{ margin: 0, ...TYPE.h24 }}>{children}</Tag>
    </div>
  );
}

/** The workout's headline on Home and its details: "5×600m". */
export function HeroNumber({ value, unit }: { value: string; unit: string }) {
  // Six characters or more ("10×400") come down a size so the unit still fits.
  const size: CSSProperties = value.length >= 6 ? { fontSize: 68, letterSpacing: "-4.6px" } : {};
  return (
    <p style={{ margin: "24px 0 0", ...TYPE.display, ...size, whiteSpace: "nowrap" }}>
      {value}
      {unit && <span style={{ ...TYPE.displayUnit, marginLeft: 10 }}>{unit}</span>}
    </p>
  );
}

/** A gym session's name, big. Louise's own longer names come down in size to fit. */
export function HeroName({ children }: { children: string }) {
  const n = children.length;
  const size: CSSProperties = n <= 9 ? {} : n <= 13 ? { fontSize: 44, lineHeight: "52px", letterSpacing: "-2.4px" } : { fontSize: 36, lineHeight: "42px", letterSpacing: "-1.6px" };
  return <p style={{ margin: "12px 0 0", ...TYPE.displayName, ...size, overflowWrap: "break-word" }}>{children}</p>;
}

/** A number with its name under it. smallUnit: "8.32km" with the km small, as on a finished run. */
export function Stat({ value, unit = "", label, smallUnit, small }: { value: string; unit?: string; label: string; smallUnit?: boolean; small?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: small ? 2 : 4, minWidth: 0 }}>
      <span style={{ ...(small ? TYPE.bodyMedium : TYPE.h24) }}>
        {value}
        {unit && (smallUnit ? <span style={{ fontSize: 14, lineHeight: 1, letterSpacing: 0 }}>{unit}</span> : unit)}
      </span>
      <span style={{ ...TYPE.small, color: GREY }}>{label}</span>
    </div>
  );
}

// ---------- Workouts ----------

export const TILE = 72;

/** A workout's square. Each type is one file in public/tiles, so a new design only means replacing that file. */
export function Tile({ name }: { name: TileName }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/tiles/${name}.svg`} alt="" width={TILE} height={TILE} draggable={false} style={{ display: "block", flexShrink: 0, borderRadius: 4 }} />;
}

/** The dashed square for a day with nothing on it. */
export function AddTile() {
  return (
    <span style={{ width: TILE, height: TILE, flexShrink: 0, borderRadius: 4, border: `1px dashed ${CONTROL_LINE}`, color: GREY, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <PlusIcon size={24} />
    </span>
  );
}

/** The three lines beside a tile: the day, the name, and how long. */
export function RowText({ over, strong, title, sub, quiet }: { over: string; strong?: boolean; title: string; sub?: string; quiet?: boolean }) {
  const clip: CSSProperties = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };
  return (
    <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 4 }}>
      <span style={{ ...TYPE.small, ...clip, color: strong ? INK : GREY }}>{over}</span>
      <span style={{ ...TYPE.bodyMedium, ...clip, color: quiet ? GREY : INK }}>{title}</span>
      {sub && <span style={{ ...TYPE.small, ...clip, color: GREY }}>{sub}</span>}
    </span>
  );
}

/** A workout in a week: the one row Home and Plan share, so they always look the same. `after` is the handle, or RowTick once done. */
export function WorkoutRow({
  tile,
  over,
  strong,
  title,
  sub,
  done,
  after,
  href,
  style,
  ...rest
}: {
  tile: TileName;
  /** The day: "Mon", "Sat · Next up", "Today · Thu 24". */
  over: string;
  /** Today's and the next workout's day is black instead of grey. */
  strong?: boolean;
  title: string;
  sub: string;
  done: boolean;
  after?: ReactNode;
  href?: string;
} & Omit<HTMLAttributes<HTMLElement>, "title">) {
  const body = (
    <>
      <Tile name={tile} />
      <RowText over={over} strong={strong} title={title} sub={sub} />
      {after}
    </>
  );
  const box: CSSProperties = { display: "flex", alignItems: "center", gap: 16, minHeight: TILE, color: INK, ...style };
  const label = `${over}, ${title}, ${sub}${done ? ", done" : ""}`;
  return href ? (
    <Link href={href} aria-label={label} {...rest} style={box}>
      {body}
    </Link>
  ) : (
    <div aria-label={label} {...rest} style={box}>
      {body}
    </div>
  );
}

const BAR = { tall: 80, mid: 32, low: 16 } as const;

/** The session from start to finish as bars, with the minutes along the bottom. mini is the half-height one on Activities cards. */
export function SessionGraph({ session, mini, animate = !mini }: { session: PlannedSession; mini?: boolean; animate?: boolean }) {
  const g = graph(session);
  const scale = mini ? 0.5 : 1;
  const height = Math.max(...g.bars.map((b) => BAR[b.height])) * scale;
  const tick: CSSProperties = { position: "absolute", top: 0, ...TYPE.tiny, color: GREY, whiteSpace: "nowrap" };
  return (
    <div>
      <div role="img" aria-label={`Session from start to finish: ${g.label}, ${g.total} minutes`} style={{ display: "flex", alignItems: "flex-end", gap: 2, height }}>
        {g.bars.map((b, i) => (
          <span
            key={i}
            className={animate ? "tick" : undefined}
            style={{ flex: `${b.min} 0 0`, minWidth: 0, height: BAR[b.height] * scale, background: b.color, ...(animate && { animationDelay: `${((i / g.bars.length) * 0.5).toFixed(2)}s` }) }}
          />
        ))}
      </div>
      {!mini && (
        <div aria-hidden="true" style={{ position: "relative", height: 21, marginTop: 4, borderTop: `1px dashed ${AXIS_LINE}` }}>
          <span style={{ ...tick, top: 4, left: 0 }}>0</span>
          {g.marks.map((m) => (
            <span key={m} style={{ ...tick, top: 4, left: `${(m / g.total) * 100}%`, transform: "translateX(-50%)" }}>
              {m}
            </span>
          ))}
          <span style={{ ...tick, top: 4, right: 0 }}>{g.total}min</span>
        </div>
      )}
    </div>
  );
}

/** The small round black tick beside a finished workout at the top of Home. */
export function DoneMark() {
  return (
    <span aria-hidden="true" style={{ width: 18, height: 18, borderRadius: 9, flexShrink: 0, background: INK, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <CheckIcon size={11} stroke={2.6} />
    </span>
  );
}

/** On the right of a done workout's row, on Home and in Plan's week: a tick in an outlined circle. */
export function RowTick() {
  return (
    <span aria-hidden="true" style={{ width: 24, height: 24, borderRadius: 12, flexShrink: 0, border: `1.5px solid ${INK}`, color: INK, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg viewBox="0 0 12 12" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
        <path d="M2.5 6.2 5 8.5 9.5 3.5" />
      </svg>
    </span>
  );
}

// ---------- Buttons and fields ----------

/** The app's buttons: primary (black), outline, danger (red outline) and text (a quiet link-like one). */
export function Button({
  kind = "primary",
  children,
  onClick,
  disabled,
  dim,
  style,
}: {
  kind?: "primary" | "outline" | "danger" | "text";
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  /** Greyed while something runs, rather than because there's something left to fill in. */
  dim?: boolean;
  style?: CSSProperties;
}) {
  const look: CSSProperties = {
    primary: disabled && !dim ? { border: 0, background: inkAlpha(0.12), color: inkAlpha(0.45) } : { border: 0, background: INK, color: "#FFFFFF" },
    outline: { border: `1px solid ${CONTROL_LINE}`, background: "#FFFFFF", color: INK },
    danger: { border: `1px solid ${DANGER}`, background: "#FFFFFF", color: DANGER },
    text: { border: 0, background: "transparent", color: GREY },
  }[kind];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        ...(kind === "text" ? { ...TYPE.smallMedium, height: 44 } : { ...TYPE.bodyMedium, height: 56 }),
        width: "100%",
        flexShrink: 0,
        padding: "0 16px",
        borderRadius: 999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        whiteSpace: "nowrap",
        opacity: dim && disabled ? 0.5 : 1,
        ...look,
        ...style,
      }}
    >
      {children}
    </button>
  );
}

export const FIELD: CSSProperties = {
  ...TYPE.body,
  width: "100%",
  height: 56,
  flexShrink: 0,
  padding: "0 16px",
  border: 0,
  borderRadius: 12,
  background: SUBTLE,
  color: INK,
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 16,
};

/** A grey box with its name on the left and what's typed on the right. */
export function TextField({ label, unit, style, ...input }: { label: string; unit?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label style={{ ...FIELD, cursor: "text" }}>
      <span style={{ color: GREY, flexShrink: 0 }}>{label}</span>
      <span style={{ flex: 1, minWidth: 0, display: "flex", justifyContent: "flex-end" }}>
        <input {...input} style={{ ...TYPE.bodyMedium, flex: 1, width: "100%", minWidth: 0, border: 0, padding: 0, background: "transparent", color: INK, outline: "none", textAlign: "right", ...style }} />
        {unit && <span style={{ ...TYPE.bodyMedium, flexShrink: 0, color: input.value ? INK : "var(--grey-2)" }}>{unit}</span>}
      </span>
    </label>
  );
}

/** Switches like Week / 16 week overview, and All / Runs / Gym. */
export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div style={{ position: "relative", display: "flex", flexShrink: 0, height: 44, padding: 4, borderRadius: 999, background: SUBTLE }}>
      {/* The white pill slides to the chosen option. */}
      <span
        aria-hidden="true"
        className="seg-pill"
        style={{ position: "absolute", top: 4, bottom: 4, left: 4, width: `calc((100% - 8px) / ${options.length})`, borderRadius: 999, background: "#FFFFFF", transform: `translateX(${index * 100}%)` }}
      />
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            style={{ ...TYPE.smallMedium, position: "relative", flex: 1, padding: 0, border: 0, borderRadius: 999, background: "transparent", color: on ? INK : GREY }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// ---------- Header and footer ----------

/**
 * The top of every screen: her initials in a grey circle, or a round back button, on the left, and the settings
 * cog on the right (left off on Settings itself).
 */
export function AppHeader({ onBack, cog = true }: { onBack?: () => void; cog?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 40 }}>
      {onBack ? (
        <button type="button" onClick={onBack} aria-label="Back" className="press" style={CIRCLE}>
          <ChevronLeft size={20} />
        </button>
      ) : (
        <span aria-hidden="true" style={CIRCLE}>
          LT
        </span>
      )}
      {cog && (
        <Link href="/settings" aria-label="Settings" className="press" style={{ width: 40, height: 40, marginRight: -8, display: "flex", alignItems: "center", justifyContent: "center", color: INK }}>
          <CogIcon size={24} />
        </Link>
      )}
    </div>
  );
}

const CIRCLE: CSSProperties = {
  ...TYPE.tinyMedium,
  width: 40,
  height: 40,
  borderRadius: 20,
  border: 0,
  padding: 0,
  background: ROUND,
  color: INK,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
};

const TABS = [
  {
    href: "/",
    label: "Home",
    icon: (on: boolean) => (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth={on ? 2.1 : 1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" />
      </svg>
    ),
  },
  {
    href: "/plan",
    label: "Plan",
    icon: (on: boolean) => (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth={on ? 2.1 : 1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="4" y="5.5" width="16" height="14.5" rx="2.5" />
        <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
      </svg>
    ),
  },
  {
    href: "/activities",
    label: "Activities",
    icon: (on: boolean) => (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth={on ? 2.1 : 1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 12.5h4l2.5-6 5 12 2.5-6H21" />
      </svg>
    ),
  },
  {
    href: "/progress",
    label: "Progress",
    icon: (on: boolean) => (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth={on ? 2.1 : 1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 19h16M5 15l4.5-4.5 3.5 3 6-6.5M15 7h4v4" />
      </svg>
    ),
  },
];

/** Fixed to the bottom of every screen. onTap runs when a tab for another screen is tapped, so the shell can show that screen's grey boxes at once. */
export function TabBar({ onTap }: { onTap?: (href: string) => void }) {
  const path = usePathname();
  const tab = path === "/" ? "/" : TABS.find((t) => t.href !== "/" && path.startsWith(t.href))?.href;
  // Workout and gym details keep the tab they were opened from. Settings has none.
  const last = useRef("/");
  useEffect(() => {
    if (tab) last.current = tab;
  }, [tab]);
  const current = tab ?? (path.startsWith("/settings") ? undefined : last.current);
  // The tapped tab lights up at once, before its screen has arrived.
  const [tapped, setTapped] = useState<string | null>(null);
  useEffect(() => setTapped(null), [path]);
  const active = tapped ?? current;
  return (
    // translateZ gives the bar its own layer, so Safari doesn't redraw it when the page behind changes.
    <nav aria-label="Main" style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 20, background: "#FFFFFF", borderTop: `1px solid ${DIVIDER}`, transform: "translateZ(0)" }}>
      <div style={{ display: "flex", maxWidth: 430, height: "calc(var(--nav-h) - 1px)", margin: "0 auto", padding: "0 8px var(--nav-gap)" }}>
        {TABS.map((t) => {
          const on = t.href === active;
          return (
            <Link
              key={t.href}
              href={t.href}
              onClick={() => {
                forgetPlanWeek();
                if (t.href === "/plan" && path === "/plan") window.dispatchEvent(new Event(PLAN_TAPPED));
                if (t.href !== current) setTapped(t.href);
                if (t.href !== path) onTap?.(t.href);
              }}
              aria-current={on ? "page" : undefined}
              style={{ ...TYPE.tinyMedium, flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "8px 0 4px", color: on ? INK : GREY }}
            >
              {t.icon(on)}
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

// ---------- Sheets ----------

/** The iPhone's own tray movement: quick to start, long and soft to settle. The same curve is in globals.css. */
const GLIDE = "cubic-bezier(0.32, 0.72, 0, 1)";
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Slides a sheet away after it has closed. Whoever opened it just stops drawing it, so its last look is put back on the
 * page for the moment it takes to leave. It can't be tapped or read out by then.
 */
function slideAway(root: HTMLElement, from: { y: string; shade: string; scroll: number }) {
  const [shade, tray] = Array.from(root.children) as HTMLElement[];
  root.inert = true;
  root.setAttribute("aria-hidden", "true");
  root.classList.add("sheet-leaving");
  document.body.append(root);
  tray.scrollTop = from.scroll;
  const timing: KeyframeAnimationOptions = { duration: 300, easing: GLIDE, fill: "forwards" };
  shade.animate([{ opacity: from.shade }, { opacity: 0 }], timing);
  const leaving = tray.animate([{ transform: from.y }, { transform: "translateY(100%)" }], timing);
  leaving.onfinish = leaving.oncancel = () => root.remove();
}

const HANDLE_H = 40;

/**
 * Pulling a sheet down by its handle or header: it follows the finger, and the page behind brightens. Letting go past
 * a quarter of its height (120px at most), or with a quick flick, closes it. Otherwise it slides back up.
 */
function usePullDown(root: { current: HTMLDivElement | null }, onClose: () => void) {
  const pull = useRef<{ id: number; startY: number; y: number; at: number; speed: number } | null>(null);
  const move = (down: number, settle: boolean) => {
    const [shade, tray] = Array.from(root.current!.children) as HTMLElement[];
    for (const el of [shade, tray]) {
      el.style.animation = "none";
      el.style.transition = settle && !calm() ? `transform 0.3s ${GLIDE}, opacity 0.3s ${GLIDE}` : "none";
    }
    tray.style.transform = down ? `translateY(${down}px)` : "";
    shade.style.opacity = down ? String(Math.max(0, 1 - down / tray.offsetHeight)) : "";
  };
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (pull.current || e.button !== 0 || !(e.target as Element).closest("[data-grab]")) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      pull.current = { id: e.pointerId, startY: e.clientY, y: e.clientY, at: e.timeStamp, speed: 0 };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const p = pull.current;
      if (p?.id !== e.pointerId) return;
      const took = e.timeStamp - p.at;
      if (took > 0) p.speed = (e.clientY - p.y) / took;
      p.y = e.clientY;
      p.at = e.timeStamp;
      move(Math.max(0, p.y - p.startY), false);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const p = pull.current;
      if (p?.id !== e.pointerId) return;
      pull.current = null;
      const down = p.y - p.startY;
      const flicked = p.speed > 0.5 && e.timeStamp - p.at < 80 && down > 10;
      if (flicked || down > Math.min(120, e.currentTarget.offsetHeight / 4)) onClose(); // slides away from where it is
      else if (down > 0) move(0, true);
    },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => {
      if (pull.current?.id !== e.pointerId) return;
      pull.current = null;
      move(0, true);
    },
  };
}

export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const pullDown = usePullDown(ref, onClose);
  useLayoutEffect(() => {
    const root = ref.current!;
    return () => {
      if (calm()) return;
      const [shade, tray] = Array.from(root.children) as HTMLElement[];
      // Where it had got to, in case it's closed while still sliding in.
      const from = { y: getComputedStyle(tray).transform, shade: getComputedStyle(shade).opacity, scroll: tray.scrollTop };
      // Once React has taken it off the page. Still there means it wasn't really closed.
      queueMicrotask(() => !root.isConnected && slideAway(root, from));
    };
  }, []);
  return (
    <div ref={ref} style={{ position: "fixed", inset: 0, zIndex: 50 }}>
      <div className="fade-in" aria-hidden="true" onClick={onClose} style={{ position: "absolute", inset: 0, background: inkAlpha(0.42) }} />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="sheet-in"
        {...pullDown}
        onScroll={(e) => e.currentTarget.toggleAttribute("data-scrolled", e.currentTarget.scrollTop > 0)}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          margin: "0 auto",
          width: "100%",
          maxWidth: 430,
          bottom: 0,
          background: "#FFFFFF",
          borderRadius: "16px 16px 0 0",
          padding: "0 24px calc(24px + env(safe-area-inset-bottom))",
          display: "flex",
          flexDirection: "column",
          gap: 24,
          maxHeight: "92dvh",
          overflowY: "auto",
          scrollPaddingTop: 104, // room for the header, which stays put
        }}
      >
        {/* The handle and the white above the title. With SheetHead it stays at the top while the rest scrolls. */}
        <div aria-hidden="true" data-grab style={{ position: "sticky", top: 0, zIndex: 2, flexShrink: 0, height: HANDLE_H, margin: "0 -24px -24px", paddingTop: 12, background: "#FFFFFF" }}>
          <span style={{ display: "block", width: 40, height: 4, margin: "0 auto", borderRadius: 2, background: ROUND }} />
        </div>
        {children}
      </section>
    </div>
  );
}

/**
 * The part of a sheet that changes. When what's in it gets taller or shorter, the sheet grows or shrinks to fit
 * instead of jumping. `view` names what's showing: a new one fades in.
 */
export function SheetBody({ view, children }: { view: string; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const first = useRef<string | null>(view); // no fade for what the sheet opens with
  useEffect(() => {
    if (view !== first.current) first.current = null;
  }, [view]);
  useLayoutEffect(() => {
    const box = outer.current!;
    let height = inner.current!.offsetHeight;
    let moving: Animation | null = null;
    const watch = new ResizeObserver(() => {
      const next = inner.current?.offsetHeight ?? height;
      if (next === height) return;
      const from = moving ? box.offsetHeight : height; // part way through the last change, carry on from there
      height = next;
      moving?.cancel();
      moving = null;
      if (calm()) return;
      const run = box.animate([{ height: `${from}px`, overflow: "clip" }, { height: `${next}px`, overflow: "clip" }], { duration: 360, easing: GLIDE });
      run.onfinish = () => {
        if (moving === run) moving = null;
      };
      moving = run;
    });
    watch.observe(inner.current!);
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={outer} style={{ flexShrink: 0 }}>
      <div ref={inner}>
        <div key={view} className={view === first.current ? undefined : "view-in"} style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          {children}
        </div>
      </div>
    </div>
  );
}

/** The words at the top of a sheet, which stay there if it scrolls, with a line under them once it has: which workout and day, the question, and a line or two under it. note is the smaller kind. */
export function SheetHead({ over, right, title, text, note }: { over?: ReactNode; right?: string; title: string; text?: string; note?: string }) {
  return (
    <div className="sheet-head" data-grab style={{ position: "sticky", top: HANDLE_H, zIndex: 2, flexShrink: 0, margin: "0 -24px -16px", padding: "0 24px 15px", background: "#FFFFFF", display: "flex", flexDirection: "column", gap: 4 }}>
      {over && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, color: GREY, ...TYPE.bodyMedium }}>
          <span>{over}</span>
          {right && <span style={{ ...TYPE.small, whiteSpace: "nowrap" }}>{right}</span>}
        </div>
      )}
      <h2 style={{ margin: 0, ...TYPE.h24 }}>{title}</h2>
      {text && <p style={{ margin: "4px 0 0", ...TYPE.body, color: GREY }}>{text}</p>}
      {note && <p style={{ margin: 0, ...TYPE.small, color: GREY }}>{note}</p>}
    </div>
  );
}

/** Stacked buttons at the bottom of a sheet. */
export function SheetButtons({ children }: { children: ReactNode }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>{children}</div>;
}

/** Asks before undoing or deleting. */
export function ConfirmSheet({ over, right, title, text, action, onConfirm, onClose }: { over: string; right: string; title: string; text?: string; action: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Sheet label={title} onClose={onClose}>
      <SheetHead over={over} right={right} title={title} text={text} />
      <SheetButtons>
        <Button
          kind="danger"
          onClick={() => {
            onClose();
            onConfirm();
          }}
        >
          {action}
        </Button>
        <Button kind="text" onClick={onClose}>
          Cancel
        </Button>
      </SheetButtons>
    </Sheet>
  );
}
