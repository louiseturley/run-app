"use client";
// Pieces for gym sessions and classes: what it works or its time and place, the fields, and the pickers.
import { useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button, CheckIcon, ChevronDown, FIELD, Sheet, SheetHead, Stat, TYPE, TextField } from "./ui";
import { formatClassTime, musclesOf } from "@/lib/gym";
import { CONTROL_LINE, DIVIDER, GREY, INK, SUBTLE } from "@/lib/session";
import type { GymSession } from "@/lib/types";

/** "Gym · strength" or "Gym · class". */
export const gymKindLabel = (g: GymSession) => (g.is_class ? "class" : "strength");

/** "6:00 pm", or empty. */
const timeText = (t: string | null | undefined) => {
  const c = formatClassTime(t);
  return c ? `${c.time} ${c.ampm}` : "";
};

/** A grey pill: 36px high, for what a gym session works. */
export const MUSCLE_CHIP: CSSProperties = { ...TYPE.smallMedium, display: "inline-flex", alignItems: "center", gap: 4, height: 36, padding: "0 12px", border: 0, borderRadius: 999, background: SUBTLE, color: INK };

/** An outlined pill to pick, black once picked. */
export const pickChip = (on: boolean): CSSProperties => ({
  ...TYPE.smallMedium,
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  height: 40,
  padding: "0 16px",
  borderRadius: 999,
  border: `1px solid ${on ? INK : CONTROL_LINE}`,
  background: on ? INK : "#FFFFFF",
  color: on ? "#FFFFFF" : INK,
});

/** Under the name on Home: what it works, or for a class its time and place. */
export function GymSummary({ gym }: { gym: GymSession }) {
  if (gym.is_class) {
    const stats = [
      { label: "Time", value: timeText(gym.class_time) },
      { label: "Gym", value: gym.gym ?? "" },
      { label: "Room", value: gym.room ?? "" },
    ].filter((c) => c.value);
    if (!stats.length) return null;
    return (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", columnGap: 12, marginTop: 28 }}>
        {stats.map((c) => (
          <Stat key={c.label} value={c.value} label={c.label} />
        ))}
      </div>
    );
  }
  const muscles = musclesOf(gym);
  if (!muscles.length) return null;
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 28 }}>
      {muscles.map((m) => (
        <span key={m} style={MUSCLE_CHIP}>
          {m}
        </span>
      ))}
    </div>
  );
}

const Value = ({ children }: { children: ReactNode }) => (
  <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, ...TYPE.bodyMedium, color: INK }}>
    <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{children}</span>
    <span style={{ color: GREY, display: "flex" }}>
      <ChevronDown />
    </span>
  </span>
);

/** The class start time. Tapping it opens the phone's own time picker. */
export function ClassTimeField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label style={{ ...FIELD, position: "relative", cursor: "pointer" }}>
      <span style={{ color: GREY }}>Starts</span>
      <Value>{timeText(value) || "–"}</Value>
      <input
        type="time"
        value={value}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        aria-label="Starts"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, border: 0, cursor: "pointer" }}
      />
    </label>
  );
}

/** A field that opens a list to pick from. */
export function DropField({ label, value, onClick }: { label: string; value: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="press" style={FIELD}>
      <span style={{ color: GREY }}>{label}</span>
      <Value>{value || "–"}</Value>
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
      <SheetHead over={eyebrow} right={right} title={title} />
      <div>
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
              style={{ ...(on ? TYPE.bodyMedium : TYPE.body), width: "100%", height: 57, padding: 0, border: 0, borderBottom: `1px solid ${DIVIDER}`, background: "transparent", color: INK, display: "flex", alignItems: "center", justifyContent: "space-between", textAlign: "left" }}
            >
              <span>{o}</span>
              {on && <CheckIcon size={16} />}
            </button>
          );
        })}
      </div>
      {allowNew && <TextField label="Add new" value={typed} placeholder={placeholder} onChange={(e) => setTyped(e.target.value)} />}
      <Button onClick={done}>Done</Button>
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
      <SheetHead over={eyebrow} right={right} title="Add to working" />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {options.map((o) => {
          const on = sel.includes(o);
          return (
            <button key={o} type="button" aria-pressed={on} onClick={() => setSel((s) => (on ? s.filter((x) => x !== o) : [...s, o]))} style={pickChip(on)}>
              {on && <CheckIcon size={16} />}
              {o}
            </button>
          );
        })}
      </div>
      <TextField label="Add new" value={typed} placeholder="Forearms" onChange={(e) => setTyped(e.target.value)} />
      <Button onClick={done}>Done</Button>
    </TopSheet>
  );
}
