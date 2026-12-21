"use client";
// Pieces for gym sessions and classes: the chips on Home, the class time and place fields, and the pickers.
import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CheckIcon, Sheet } from "./ui";
import { formatClassTime, musclesOf, placeOf } from "@/lib/gym";
import { GREY, INK, LOOKS } from "@/lib/session";
import type { GymSession } from "@/lib/types";

const TINT = LOOKS.gym.tint;
const FIELD_BG = "#F2F3F0";

export function ClockIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

export function PinIcon({ size = 17 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
      <circle cx="12" cy="10" r="2.3" />
    </svg>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 10l5 5 5-5" />
    </svg>
  );
}

export function XIcon() {
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M7 7l10 10M17 7L7 17" />
    </svg>
  );
}

export function SmallPlus() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 6v12M6 12h12" />
    </svg>
  );
}

/** "Gym · strength" or "Gym · class". */
export const gymKindLabel = (g: GymSession) => (g.is_class ? "class" : "strength");

/** Under the name on Home: what it works, or for a class its time and place. */
export function GymSummary({ gym, marginTop = 18 }: { gym: GymSession; marginTop?: number }) {
  if (gym.is_class) {
    const t = formatClassTime(gym.class_time);
    const place = placeOf(gym);
    if (!t && !place) return null;
    return (
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop }}>
        {t && (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 40, padding: "0 16px", borderRadius: 999, background: TINT, fontSize: 17, fontWeight: 600, letterSpacing: "-0.01em" }}>
            <ClockIcon />
            {t.time} {t.ampm}
          </span>
        )}
        {place && (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7, height: 40, padding: "0 16px", borderRadius: 999, border: `1.5px solid ${TINT}`, boxSizing: "border-box", fontSize: 15, fontWeight: 500 }}>
            <PinIcon />
            {place}
          </span>
        )}
      </div>
    );
  }
  const muscles = musclesOf(gym);
  if (!muscles.length) return null;
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop }}>
      {muscles.map((m) => (
        <span key={m} style={{ fontSize: 13, fontWeight: 500, padding: "6px 12px", borderRadius: 999, background: TINT, color: INK }}>
          {m}
        </span>
      ))}
    </div>
  );
}

/** The big class time box. Tapping it opens the phone's own time picker. */
export function ClassTimeField({ label, value, onChange, size = 40, marginTop = 16 }: { label: string; value: string; onChange: (v: string) => void; size?: number; marginTop?: number }) {
  const t = formatClassTime(value) ?? { time: "–", ampm: "" };
  return (
    <label style={{ position: "relative", display: "flex", flexDirection: "column", gap: 8, marginTop, padding: size >= 40 ? "14px 16px 12px" : "12px 16px 10px", borderRadius: 18, background: FIELD_BG, cursor: "pointer" }}>
      <span style={{ fontSize: 13, color: GREY }}>{label}</span>
      <span style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
        <span style={{ fontSize: size, lineHeight: 1, fontWeight: "var(--display-weight)", letterSpacing: "-0.05em" }}>{t.time}</span>
        <span style={{ fontSize: 14, color: GREY }}>{t.ampm}</span>
      </span>
      <input
        type="time"
        value={value}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        aria-label={label}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, border: 0, cursor: "pointer" }}
      />
    </label>
  );
}

/** A grey box that opens a list to pick from. */
export function DropField({ label, value, onClick, marginTop = 12 }: { label: string; value: string; onClick: () => void; marginTop?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="press"
      style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "stretch", gap: 4, marginTop, padding: "11px 14px 11px 16px", border: 0, borderRadius: 18, background: FIELD_BG, color: INK, textAlign: "left" }}
    >
      <span style={{ fontSize: 13, color: GREY }}>{label}</span>
      <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
        <span style={{ fontSize: 18, letterSpacing: "-0.02em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{value || "–"}</span>
        <span style={{ color: GREY, display: "flex" }}>
          <Chevron />
        </span>
      </span>
    </button>
  );
}

/** A sheet over a sheet: drawn on the page itself so it sits above whatever opened it. */
function TopSheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <div style={{ position: "relative", zIndex: 60 }}>
      <Sheet label={label} onClose={onClose}>
        {children}
      </Sheet>
    </div>,
    document.body,
  );
}

function SheetHead({ eyebrow, right, title }: { eyebrow: ReactNode; right?: string; title: string }) {
  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 500, color: GREY, marginTop: 20 }}>
        <span>{eyebrow}</span>
        {right && <span>{right}</span>}
      </div>
      <h2 style={{ margin: "6px 0 8px", fontSize: 30, lineHeight: 1.05, fontWeight: "var(--display-weight)", letterSpacing: "-0.04em" }}>{title}</h2>
    </>
  );
}

function AddNewField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 18, padding: "12px 16px", borderRadius: 18, background: FIELD_BG }}>
      <span style={{ fontSize: 13, color: GREY }}>Add new</span>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        style={{ border: 0, padding: 0, background: "transparent", fontSize: 20, letterSpacing: "-0.02em", color: INK, outline: "none", minWidth: 0 }}
      />
    </label>
  );
}

const doneButton = { marginTop: 22, height: 54, border: 0, borderRadius: 999, background: INK, color: "#FFFFFF", fontSize: 16, fontWeight: 600 } as const;

/** Pick one from a list (a gym, a room), or type a new one. */
export function ChoiceSheet({
  title,
  eyebrow,
  right,
  options,
  value,
  placeholder,
  allowNew = true,
  onPick,
  onClose,
}: {
  title: string;
  eyebrow: ReactNode;
  right?: string;
  options: string[];
  value: string;
  placeholder: string;
  allowNew?: boolean;
  onPick: (v: string) => void;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState(value);
  const [typed, setTyped] = useState("");
  const done = () => {
    const v = typed.trim() || picked;
    if (v) onPick(v);
    onClose();
  };
  return (
    <TopSheet label={title} onClose={onClose}>
      <SheetHead eyebrow={eyebrow} right={right} title={title} />
      {options.map((o) => {
        const on = !typed.trim() && o === picked;
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            onClick={() => {
              setPicked(o);
              setTyped("");
            }}
            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 54, border: 0, borderBottom: "1px solid rgba(14, 42, 44, 0.1)", background: "transparent", color: INK, fontSize: 17, letterSpacing: "-0.01em", fontWeight: on ? 600 : 400, padding: 0, textAlign: "left" }}
          >
            <span>{o}</span>
            {on && <CheckIcon size={14} />}
          </button>
        );
      })}
      {allowNew && <AddNewField value={typed} onChange={setTyped} placeholder={placeholder} />}
      <button type="button" onClick={done} style={doneButton}>
        Done
      </button>
    </TopSheet>
  );
}

/** "Add to working": tick any of the muscles not already on, or type a new one. */
export function MuscleSheet({
  eyebrow,
  right,
  options,
  onAdd,
  onClose,
}: {
  eyebrow: ReactNode;
  right?: string;
  options: string[];
  onAdd: (muscles: string[]) => void;
  onClose: () => void;
}) {
  const [sel, setSel] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const done = () => {
    const extra = typed.trim();
    onAdd(extra && !sel.includes(extra) ? [...sel, extra] : sel);
    onClose();
  };
  return (
    <TopSheet label="Add to working" onClose={onClose}>
      <SheetHead eyebrow={eyebrow} right={right} title="Add to working" />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
        {options.map((o) => {
          const on = sel.includes(o);
          return (
            <button
              key={o}
              type="button"
              aria-pressed={on}
              onClick={() => setSel((s) => (on ? s.filter((x) => x !== o) : [...s, o]))}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                height: 36,
                padding: "0 14px",
                borderRadius: 999,
                fontSize: 14,
                fontWeight: 500,
                background: on ? TINT : "#FFFFFF",
                border: `1.5px solid ${on ? TINT : "rgba(14, 42, 44, 0.18)"}`,
                color: on ? INK : GREY,
              }}
            >
              {on && <CheckIcon size={14} />}
              {o}
            </button>
          );
        })}
      </div>
      <AddNewField value={typed} onChange={setTyped} placeholder="Forearms" />
      <button type="button" onClick={done} style={doneButton}>
        Done
      </button>
    </TopSheet>
  );
}
