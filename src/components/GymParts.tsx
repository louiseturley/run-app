"use client";
// Pieces for gym sessions and classes: what it works or its time and place, the fields, and the pickers.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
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
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", columnGap: 16, marginTop: 16 }}>
        {stats.map((c) => (
          <Stat key={c.label} value={c.value} label={c.label} />
        ))}
      </div>
    );
  }
  const muscles = musclesOf(gym);
  if (!muscles.length) return null;
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
      {muscles.map((m) => (
        <span key={m} style={MUSCLE_CHIP}>
          {m}
        </span>
      ))}
    </div>
  );
}

const Value = ({ open, children }: { open?: boolean; children: ReactNode }) => (
  <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, ...TYPE.bodyMedium, color: INK }}>
    <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{children}</span>
    <span className="turn" style={{ color: GREY, display: "flex", transform: open ? "rotate(180deg)" : undefined }}>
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

/**
 * A field whose choices unfold under it, for use inside a sheet (so a second sheet never opens on top).
 * Tapping one picks it and folds the list away. With addNew, the last line takes a new one.
 */
export function DropList({ label, value, options, open, onToggle, onPick, addNew }: { label: string; value: string; options: string[]; open: boolean; onToggle: () => void; onPick: (v: string) => void; addNew?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState("");
  const before = useRef(value); // what to go back to if she clears what she typed
  // As the sheet grows to fit the list, keep the list in sight.
  useEffect(() => {
    if (!open) return setTyped("");
    const end = performance.now() + 450;
    let frame = requestAnimationFrame(function follow() {
      box.current?.scrollIntoView({ block: "nearest" });
      if (performance.now() < end) frame = requestAnimationFrame(follow);
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);
  const typing = typed.trim() !== "";
  const all = typing || options.includes(value) ? options : [...options, value];
  return (
    <div ref={box} style={{ borderRadius: 12, background: SUBTLE, flexShrink: 0 }}>
      <button type="button" aria-expanded={open} onClick={onToggle} className="press" style={FIELD}>
        <span style={{ color: GREY }}>{label}</span>
        <Value open={open}>{value || "–"}</Value>
      </button>
      {open && (
        <div role="group" aria-label={label} className="view-in" style={{ padding: "0 16px" }}>
          {all.map((o) => {
            const on = !typing && o === value;
            return (
              <button key={o} type="button" aria-pressed={on} onClick={() => { onPick(o); onToggle(); }} style={{ ...(on ? TYPE.bodyMedium : TYPE.body), width: "100%", height: 48, padding: 0, border: 0, borderTop: `1px solid ${DIVIDER}`, background: "transparent", color: INK, display: "flex", alignItems: "center", justifyContent: "space-between", textAlign: "left" }}>
                <span>{o}</span>
                {on && <CheckIcon size={16} />}
              </button>
            );
          })}
          {addNew && (
            <label style={{ ...TYPE.body, height: 48, borderTop: `1px solid ${DIVIDER}`, display: "flex", alignItems: "center", gap: 16, cursor: "text" }}>
              <span style={{ color: GREY, flexShrink: 0 }}>Add new</span>
              <input
                value={typed}
                placeholder={addNew}
                enterKeyHint="done"
                onChange={(e) => {
                  if (!typing) before.current = value;
                  setTyped(e.target.value);
                  onPick(e.target.value.trim() || before.current);
                }}
                onKeyDown={(e) => e.key === "Enter" && typing && onToggle()}
                style={{ ...TYPE.bodyMedium, flex: 1, minWidth: 0, border: 0, padding: 0, background: "transparent", color: INK, outline: "none", textAlign: "right" }}
              />
            </label>
          )}
        </div>
      )}
    </div>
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
