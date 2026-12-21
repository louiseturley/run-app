"use client";
// Gym details: what the session works (chips with × and Add), or for a class its time and place.
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ChoiceSheet, ClassTimeField, DropField, MuscleSheet, SmallPlus, XIcon, gymKindLabel } from "@/components/GymParts";
import { ChevronLeft, TickButton, TopBar } from "@/components/ui";
import { formatDay } from "@/lib/dates";
import { DEFAULT_CLASS_TIME, DEFAULT_GYM, GYMS, MUSCLE_OPTIONS, ROOMS, defaultRoom, musclesOf, withUsed } from "@/lib/gym";
import { TOTAL_WEEKS, weekOf } from "@/lib/plan";
import { DIVIDER, GREY, INK, LOOKS } from "@/lib/session";
import { useStore } from "@/lib/store";

export default function GymDetails() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { gyms, toggleGym, updateGym, deleteGym } = useStore();
  const [picker, setPicker] = useState<"muscles" | "gym" | "room" | null>(null);
  const g = gyms.find((x) => x.id === decodeURIComponent(id));

  const back = () => (window.history.length > 1 ? router.back() : router.push("/"));

  if (!g) {
    return (
      <main className="screen">
        <TopBar left={<BackButton onClick={back} />} />
        <p style={{ marginTop: 30, fontSize: 17 }}>This gym session isn’t in your plan any more.</p>
        <Link href="/" style={{ fontSize: 15, fontWeight: 600 }}>
          Back to today
        </Link>
      </main>
    );
  }

  const muscles = musclesOf(g);
  const nameSize = g.name.length <= 5 ? 84 : g.name.length <= 8 ? 58 : 44;
  const eyebrow = (
    <>
      <span style={{ color: INK, fontWeight: 600 }}>{g.is_class ? g.name : "Gym"}</span> · {g.is_class ? g.gym || DEFAULT_GYM : g.name}
    </>
  );

  return (
    <main className="screen" style={{ paddingBottom: 140 }}>
      <TopBar
        left={
          <>
            <BackButton onClick={back} />
            {formatDay(g.date)}
          </>
        }
        right={`Week ${weekOf(g.date)} / ${TOTAL_WEEKS}`}
      />

      <section aria-label="Gym session" style={{ display: "flex", flexDirection: "column", marginTop: 30 }}>
        <div style={{ fontSize: 13, fontWeight: 500, color: GREY }}>
          <span style={{ color: INK, fontWeight: 600 }}>Gym</span> · {gymKindLabel(g)}
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, marginTop: 8 }}>
          <h1 style={{ margin: 0, minWidth: 0, fontSize: nameSize, lineHeight: 0.95, fontWeight: 400, letterSpacing: "-0.06em", overflowWrap: "break-word" }}>{g.name}</h1>
          <TickButton done={g.done} color={LOOKS.gym.color} onClick={() => toggleGym(g.id)} label="gym" style={{ marginBottom: 6 }} />
        </div>
      </section>

      {g.is_class ? (
        <>
          <Label left="Class time" right="Tap to change" />
          <ClassTimeField label="Starts" value={g.class_time || DEFAULT_CLASS_TIME} onChange={(v) => updateGym(g.id, { class_time: v })} />
          <Label left="Where" />
          <div style={{ display: "flex", gap: 8 }}>
            <DropField label="Gym" value={g.gym || DEFAULT_GYM} onClick={() => setPicker("gym")} marginTop={16} />
            <DropField label="Room" value={g.room || defaultRoom(g.name)} onClick={() => setPicker("room")} marginTop={16} />
          </div>
        </>
      ) : (
        <>
          <Label left="Working" />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
            {muscles.map((m) => (
              <button
                key={m}
                type="button"
                aria-label={`Remove ${m}`}
                onClick={() => updateGym(g.id, { muscles: muscles.filter((x) => x !== m) })}
                className="press"
                style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 36, padding: "0 12px 0 14px", border: 0, borderRadius: 999, fontSize: 14, fontWeight: 500, background: LOOKS.gym.tint, color: INK }}
              >
                {m}
                <span style={{ display: "flex", opacity: 0.6 }}>
                  <XIcon />
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPicker("muscles")}
              className="press"
              style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 36, padding: "0 14px", border: 0, borderRadius: 999, fontSize: 14, fontWeight: 600, background: INK, color: "#FFFFFF" }}
            >
              <SmallPlus />
              Add
            </button>
          </div>
        </>
      )}

      <button
        type="button"
        onClick={() => {
          if (confirm(g.is_class ? "Delete this class?" : "Delete this gym session?")) {
            deleteGym(g.id);
            back();
          }
        }}
        style={{ width: "100%", marginTop: 68, height: 48, border: "1.5px solid #B3261E", borderRadius: 999, background: "#FFFFFF", color: "#B3261E", fontSize: 15, fontWeight: 600 }}
      >
        {g.is_class ? "Delete this class" : "Delete this gym session"}
      </button>

      {picker === "muscles" && (
        <MuscleSheet
          eyebrow={eyebrow}
          right={formatDay(g.date)}
          options={withUsed(MUSCLE_OPTIONS, gyms.flatMap((x) => musclesOf(x))).filter((m) => !muscles.includes(m))}
          onAdd={(add) => add.length && updateGym(g.id, { muscles: [...muscles, ...add] })}
          onClose={() => setPicker(null)}
        />
      )}
      {picker === "gym" && (
        <ChoiceSheet
          title="Gym"
          eyebrow={eyebrow}
          right={formatDay(g.date)}
          options={GYMS}
          value={g.gym || DEFAULT_GYM}
          placeholder=""
          allowNew={false}
          onPick={(v) => updateGym(g.id, { gym: v })}
          onClose={() => setPicker(null)}
        />
      )}
      {picker === "room" && (
        <ChoiceSheet
          title="Room"
          eyebrow={eyebrow}
          right={formatDay(g.date)}
          options={withUsed(ROOMS, gyms.map((x) => x.room))}
          value={g.room || defaultRoom(g.name)}
          placeholder="Spin room"
          onPick={(v) => updateGym(g.id, { room: v })}
          onClose={() => setPicker(null)}
        />
      )}
    </main>
  );
}

function Label({ left, right }: { left: string; right?: ReactNode }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600, marginTop: 34, paddingBottom: 10, borderBottom: `1px solid ${DIVIDER}` }}>
      <span>{left}</span>
      {right && <span style={{ color: GREY, fontWeight: 500 }}>{right}</span>}
    </div>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Back"
      style={{ width: 32, height: 32, marginLeft: -8, border: 0, background: "transparent", color: INK, display: "flex", alignItems: "center", justifyContent: "center" }}
    >
      <ChevronLeft />
    </button>
  );
}
