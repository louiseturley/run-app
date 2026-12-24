"use client";
// "Add a workout" sheet: pick a day, then a gym session or a run.
import { useState } from "react";
import { ClassTimeField, DropList, pickChip } from "./GymParts";
import { Button, CheckIcon, Segmented, Sheet, SheetBody, SheetButtons, SheetHead, TYPE, TextField } from "./ui";
import { dayName, dayOfMonth } from "@/lib/dates";
import { CONTROL_LINE, DIVIDER, GREY, INK } from "@/lib/session";
import { useStore } from "@/lib/store";
import { DEFAULT_CLASS_TIME, DEFAULT_GYM, GYMS, ROOMS, defaultRoom, isClassName, withUsed } from "@/lib/gym";
import { GYM_PRESETS } from "@/lib/types";

export function AddSheet({ days, today, initialDate, onClose }: { days: string[]; today: string; initialDate: string; onClose: () => void }) {
  const { gyms, addGym, addRun } = useStore();
  const [date, setDate] = useState(initialDate);
  const [kind, setKind] = useState<"gym" | "run">("gym");
  const [gym, setGym] = useState<string>(GYM_PRESETS[0]);
  const [own, setOwn] = useState<string | null>(null);
  const [mins, setMins] = useState("30");
  const [name, setName] = useState("Easy run");
  // Classes (BodyPump, Pilates, or her own when ticked) get a time and a place.
  const [isClass, setIsClass] = useState<boolean>(isClassName(GYM_PRESETS[0]));
  const [classTime, setClassTime] = useState(DEFAULT_CLASS_TIME);
  const [place, setPlace] = useState(DEFAULT_GYM);
  const [room, setRoom] = useState(defaultRoom(GYM_PRESETS[0]));
  // Which list is unfolded: one at a time.
  const [picker, setPicker] = useState<"gym" | "room" | null>(null);
  const unfold = (which: "gym" | "room") => setPicker((p) => (p === which ? null : which));

  const gymName = own !== null ? own.trim() : gym;
  const minutes = Math.round(Number(mins));
  const canAdd = kind === "gym" ? gymName.length > 0 : minutes > 0 && minutes <= 300;

  const add = () => {
    if (!canAdd) return;
    if (kind === "gym") addGym(isClass ? { date, name: gymName, is_class: true, class_time: classTime, gym: place, room } : { date, name: gymName });
    else addRun({ date, minutes, name });
    onClose();
  };

  return (
    <Sheet label="Add a workout" onClose={onClose}>
      <SheetHead title="Add a workout" />
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", gap: 4 }}>
        {days.map((d) => {
          const past = d < today;
          const on = d === date;
          return (
            <button
              key={d}
              type="button"
              disabled={past}
              aria-pressed={on}
              onClick={() => setDate(d)}
              style={{
                flex: 1,
                minWidth: 0,
                height: 56,
                padding: 0,
                borderRadius: 12,
                border: `1px solid ${on ? INK : CONTROL_LINE}`,
                background: on ? INK : "#FFFFFF",
                color: on ? "#FFFFFF" : INK,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: past ? 0.35 : 1,
                cursor: past ? "default" : "pointer",
              }}
            >
              <span style={TYPE.tiny}>{dayName(d)}</span>
              <span style={TYPE.bodyMedium}>{dayOfMonth(d)}</span>
            </button>
          );
        })}
      </div>
        <Segmented
          options={[
            { value: "gym", label: "Gym" },
            { value: "run", label: "Run" },
          ]}
          value={kind}
          onChange={setKind}
        />
      </div>

      <SheetBody view={kind}>
      {kind === "gym" ? (
        <>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <span style={{ ...TYPE.small, color: GREY }}>What are you training?</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {GYM_PRESETS.map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={own === null && gym === g}
                onClick={() => {
                  setGym(g);
                  setOwn(null);
                  setIsClass(isClassName(g));
                  setPicker(null);
                  setRoom(defaultRoom(g));
                }}
                style={pickChip(own === null && gym === g)}
              >
                {g}
              </button>
            ))}
            {own === null ? (
              <button
                type="button"
                onClick={() => {
                  setOwn("");
                  setIsClass(false);
                  setPicker(null);
                  setRoom(defaultRoom(""));
                }}
                style={pickChip(false)}
              >
                + Your own
              </button>
            ) : (
              <input
                autoFocus
                value={own}
                placeholder="Your own"
                onChange={(e) => setOwn(e.target.value)}
                aria-label="Your own"
                style={{ ...pickChip(true), fontSize: 16, outline: "none", minWidth: 160, flex: 1 }}
              />
            )}
          </div>
          </div>
          <button
            type="button"
            role="checkbox"
            aria-checked={isClass}
            onClick={() => {
              setIsClass((c) => !c);
              setPicker(null);
            }}
            style={{ ...TYPE.bodyMedium, display: "flex", alignItems: "center", gap: 12, padding: "16px 0 0", border: 0, borderTop: `1px solid ${DIVIDER}`, background: "transparent", color: INK, textAlign: "left" }}
          >
            <span aria-hidden="true" style={{ width: 24, height: 24, borderRadius: 4, flexShrink: 0, border: `1px solid ${isClass ? INK : CONTROL_LINE}`, background: isClass ? INK : "#FFFFFF", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {isClass && <CheckIcon size={16} />}
            </span>
            It’s a class
          </button>
          {isClass && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: -8 }}>
              <ClassTimeField value={classTime} onChange={setClassTime} />
              <DropList label="Gym" value={place} options={GYMS} open={picker === "gym"} onToggle={() => unfold("gym")} onPick={setPlace} />
              <DropList label="Room" value={room} options={withUsed(ROOMS, gyms.map((g) => g.room))} open={picker === "room"} onToggle={() => unfold("room")} onPick={setRoom} addNew="Spin room" />
            </div>
          )}
        </>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <TextField label="Aim for" unit="min" inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value.replace(/[^\d]/g, "").slice(0, 3))} />
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
      )}
      </SheetBody>

      <SheetButtons>
        <Button disabled={!canAdd} onClick={add}>
          Add to {dayName(date)}
        </Button>
        <Button kind="text" onClick={onClose}>
          Cancel
        </Button>
      </SheetButtons>
    </Sheet>
  );
}
