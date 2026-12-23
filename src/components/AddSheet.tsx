"use client";
// "Add a workout" sheet: pick a day, then a gym session or a run.
import { useState } from "react";
import { ChoiceSheet, ClassTimeField, DropField } from "./GymParts";
import { CheckIcon, Segmented, Sheet } from "./ui";
import { dayName, dayOfMonth } from "@/lib/dates";
import { GREY, INK, DIVIDER, FIELD_BG, inkAlpha } from "@/lib/session";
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
  const [picker, setPicker] = useState<"gym" | "room" | null>(null);

  const gymName = own !== null ? own.trim() : gym;
  const minutes = Math.round(Number(mins));
  const canAdd = kind === "gym" ? gymName.length > 0 : minutes > 0 && minutes <= 300;

  const add = () => {
    if (!canAdd) return;
    if (kind === "gym") addGym(isClass ? { date, name: gymName, is_class: true, class_time: classTime, gym: place, room } : { date, name: gymName });
    else addRun({ date, minutes, name });
    onClose();
  };

  const chip = (on: boolean) =>
    ({
      height: 40,
      padding: "0 14px",
      borderRadius: 999,
      border: on ? 0 : `1.5px solid ${inkAlpha(0.2)}`,
      background: on ? INK : "#FFFFFF",
      color: on ? "#FFFFFF" : INK,
      fontSize: 14,
      fontWeight: 500,
    }) as const;

  return (
    <Sheet label="Add a workout" onClose={onClose}>
      <h2 style={{ margin: "20px 0 14px", fontSize: 30, lineHeight: 1.05, fontWeight: "var(--display-weight)", letterSpacing: "-0.04em" }}>Add a workout</h2>
      <div style={{ display: "flex", gap: 5 }}>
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
                height: 52,
                borderRadius: 14,
                border: on ? 0 : `1.5px solid ${inkAlpha(0.15)}`,
                background: on ? INK : "#FFFFFF",
                color: on ? "#FFFFFF" : INK,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
                opacity: past ? 0.35 : 1,
                cursor: past ? "default" : "pointer",
              }}
            >
              <span style={{ fontSize: 11 }}>{dayName(d)}</span>
              <span style={{ fontSize: 15, fontWeight: 500 }}>{dayOfMonth(d)}</span>
            </button>
          );
        })}
      </div>
      <div style={{ marginTop: 14 }}>
        <Segmented
          height={32}
          options={[
            { value: "gym", label: "Gym" },
            { value: "run", label: "Run" },
          ]}
          value={kind}
          onChange={setKind}
        />
      </div>

      {kind === "gym" ? (
        <>
          <span style={{ fontSize: 13, color: GREY, marginTop: 18 }}>What are you training?</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
            {GYM_PRESETS.map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={own === null && gym === g}
                onClick={() => {
                  setGym(g);
                  setOwn(null);
                  setIsClass(isClassName(g));
                  setRoom(defaultRoom(g));
                }}
                style={chip(own === null && gym === g)}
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
                  setRoom(defaultRoom(""));
                }}
                style={chip(false)}
              >
                + Your own
              </button>
            ) : (
              <input
                autoFocus
                value={own}
                placeholder="Your own"
                onChange={(e) => setOwn(e.target.value)}
                style={{ ...chip(true), outline: "none", minWidth: 160, flex: 1 }}
              />
            )}
          </div>
          <button
            type="button"
            role="checkbox"
            aria-checked={isClass}
            onClick={() => setIsClass((c) => !c)}
            style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 16, padding: "14px 0 0", border: 0, borderTop: `1px solid ${DIVIDER}`, background: "transparent", color: INK, textAlign: "left" }}
          >
            <span
              aria-hidden="true"
              style={{ width: 24, height: 24, borderRadius: 7, flexShrink: 0, boxSizing: "border-box", border: isClass ? 0 : `1.5px solid ${inkAlpha(0.3)}`, background: isClass ? INK : "#FFFFFF", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              {isClass && <CheckIcon size={14} />}
            </span>
            <span style={{ flex: 1, fontSize: 15, fontWeight: 600 }}>It’s a class</span>
          </button>
          {isClass && (
            <>
              <ClassTimeField label="Class starts" value={classTime} onChange={setClassTime} size={32} marginTop={14} />
              <div style={{ display: "flex", gap: 8 }}>
                <DropField label="Gym" value={place} onClick={() => setPicker("gym")} marginTop={8} />
                <DropField label="Room" value={room} onClick={() => setPicker("room")} marginTop={8} />
              </div>
            </>
          )}
          {picker === "gym" && (
            <ChoiceSheet title="Gym" eyebrow={<span style={{ color: INK, fontWeight: 600 }}>{gymName || "Class"}</span>} options={GYMS} value={place} placeholder="" allowNew={false} onPick={setPlace} onClose={() => setPicker(null)} />
          )}
          {picker === "room" && (
            <ChoiceSheet
              title="Room"
              eyebrow={
                <>
                  <span style={{ color: INK, fontWeight: 600 }}>{gymName || "Class"}</span> · {place}
                </>
              }
              options={withUsed(ROOMS, [...gyms.map((g) => g.room), room])}
              value={room}
              placeholder="Spin room"
              onPick={setRoom}
              onClose={() => setPicker(null)}
            />
          )}
        </>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10, marginTop: 18 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0, padding: "14px 16px 12px", borderRadius: 18, background: FIELD_BG }}>
            <span style={{ fontSize: 13, color: GREY }}>Aim for</span>
            <span style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
              <input
                inputMode="numeric"
                className="num"
                value={mins}
                onChange={(e) => setMins(e.target.value.replace(/[^\d]/g, "").slice(0, 3))}
                style={{ width: "100%", minWidth: 0, border: 0, padding: 0, background: "transparent", fontSize: 40, lineHeight: 1, fontWeight: "var(--display-weight)", letterSpacing: "-0.05em", color: INK, outline: "none" }}
              />
              <span style={{ fontSize: 14, color: GREY, flexShrink: 0 }}>min</span>
            </span>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 8, padding: "14px 16px 12px", borderRadius: 18, background: FIELD_BG, minWidth: 0 }}>
            <span style={{ fontSize: 13, color: GREY }}>Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={{ border: 0, padding: 0, background: "transparent", fontSize: 20, lineHeight: 1.6, color: INK, outline: "none", minWidth: 0 }}
            />
          </label>
        </div>
      )}

      <button
        type="button"
        disabled={!canAdd}
        onClick={add}
        style={{ marginTop: 24, height: 54, border: 0, borderRadius: 999, background: INK, color: "#FFFFFF", fontSize: 16, fontWeight: 600, opacity: canAdd ? 1 : 0.4 }}
      >
        Add to {dayName(date)}
      </button>
      <button type="button" onClick={onClose} style={{ marginTop: 6, height: 44, border: 0, background: "transparent", color: GREY, fontSize: 15, fontWeight: 500 }}>
        Cancel
      </button>
    </Sheet>
  );
}
