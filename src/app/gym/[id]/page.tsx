"use client";
// Gym details: what the session works (chips with × and Add), or for a class its time and place.
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ChoiceSheet, ClassTimeField, DropField, MUSCLE_CHIP, MuscleSheet, gymKindLabel } from "@/components/GymParts";
import { Button, ConfirmSheet, Heading, HeroName, PlusIcon, Section, TYPE, TitleBlock, XIcon } from "@/components/ui";
import { formatDay, todayNZ } from "@/lib/dates";
import { DEFAULT_CLASS_TIME, DEFAULT_GYM, GYMS, MUSCLE_OPTIONS, ROOMS, defaultRoom, musclesOf, withUsed } from "@/lib/gym";
import { GREY, INK, LOOKS } from "@/lib/session";
import { useStore } from "@/lib/store";

export default function GymDetails() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { gyms, toggleGym, updateGym, deleteGym } = useStore();
  const [picker, setPicker] = useState<"muscles" | "gym" | "room" | "delete" | null>(null);
  const g = gyms.find((x) => x.id === decodeURIComponent(id));

  const back = () => (window.history.length > 1 ? router.back() : router.push("/"));

  if (!g) {
    return (
      <main className="screen">
        <Section first style={{ gap: 16 }}>
          <p style={{ margin: 0, ...TYPE.body }}>This gym session isn’t in your plan any more.</p>
          <Link href="/" style={TYPE.bodyMedium}>
            Back to today
          </Link>
        </Section>
      </main>
    );
  }

  const muscles = musclesOf(g);
  const eyebrow = g.is_class ? `${g.name} · ${g.gym || DEFAULT_GYM}` : `Gym · ${g.name}`;
  const undo = g.done && (
    <Button kind="text" onClick={() => toggleGym(g.id)} style={{ marginTop: 48, marginBottom: -12 }}>
      Undo complete
    </Button>
  );

  return (
    <main className="screen">
      <Section first label="Gym session">
        <TitleBlock over={g.date === todayNZ() ? "Today" : formatDay(g.date)} right={g.done && <span style={{ color: LOOKS.gym.text }}>Complete</span>}>
          Gym · <span style={{ color: GREY }}>{gymKindLabel(g)}</span>
        </TitleBlock>
        <HeroName>{g.name}</HeroName>
        {!g.done && (
          <Button kind="outline" onClick={() => toggleGym(g.id)} style={{ marginTop: 40 }}>
            Mark as complete
          </Button>
        )}
      </Section>

      {g.is_class ? (
        <Section label="Time and place">
          <Heading right="Tap to change">Time and place</Heading>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 16 }}>
            <ClassTimeField value={g.class_time || DEFAULT_CLASS_TIME} onChange={(v) => updateGym(g.id, { class_time: v })} />
            <DropField label="Gym" value={g.gym || DEFAULT_GYM} onClick={() => setPicker("gym")} />
            <DropField label="Room" value={g.room || defaultRoom(g.name)} onClick={() => setPicker("room")} />
          </div>
          {undo}
        </Section>
      ) : (
        <Section label="Working">
          <Heading>Working</Heading>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
            {muscles.map((m) => (
              <button key={m} type="button" aria-label={`Remove ${m}`} onClick={() => updateGym(g.id, { muscles: muscles.filter((x) => x !== m) })} className="press" style={{ ...MUSCLE_CHIP, paddingRight: 8 }}>
                {m}
                <XIcon />
              </button>
            ))}
            <button type="button" onClick={() => setPicker("muscles")} className="press" style={{ ...MUSCLE_CHIP, background: INK, color: "#FFFFFF" }}>
              <PlusIcon size={16} />
              Add
            </button>
          </div>
          {undo}
        </Section>
      )}

      <Section>
        <Button kind="danger" onClick={() => setPicker("delete")}>
          {g.is_class ? "Delete this class" : "Delete this gym session"}
        </Button>
      </Section>

      {picker === "delete" && (
        <ConfirmSheet
          over={eyebrow}
          right={formatDay(g.date)}
          title={g.is_class ? "Delete this class?" : "Delete this gym session?"}
          action={g.is_class ? "Delete class" : "Delete gym session"}
          onConfirm={() => {
            deleteGym(g.id);
            back();
          }}
          onClose={() => setPicker(null)}
        />
      )}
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
