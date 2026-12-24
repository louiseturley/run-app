"use client";
// Workout details: what to run, step by step, and which shoes. Once done, what was run against the plan.
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { CompleteDetails } from "@/components/CompleteDetails";
import { useRunTick } from "@/components/LogRunSheet";
import { Button, ConfirmSheet, Heading, HeroNumber, Section, SessionGraph, TYPE, TitleBlock } from "@/components/ui";
import { formatDay, todayNZ } from "@/lib/dates";
import { DIVIDER, GREY, SUBTLE, description, estimateKm, formatKm, headline, shoeOf, slotLabel, steps, tips, title, type Step } from "@/lib/session";
import { useStore } from "@/lib/store";

export default function SessionDetails() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { sessions, deleteSession } = useStore();
  const { tick, sheet } = useRunTick();
  const s = sessions.find((x) => x.id === decodeURIComponent(id));
  const today = todayNZ();

  const back = () => (window.history.length > 1 ? router.back() : router.push("/"));

  if (!s) {
    return (
      <main className="screen">
        <Section first style={{ gap: 16 }}>
          <p style={{ margin: 0, ...TYPE.body }}>This workout isn’t in your plan any more.</p>
          <Link href="/" style={TYPE.bodyMedium}>
            Back to today
          </Link>
        </Section>
      </main>
    );
  }

  const dayTitle = s.date === today ? "Today" : formatDay(s.date);
  const deleteRun = s.source === "manual" && (
    <DeleteRun
      name={`${title(s)} · Manual`}
      day={formatDay(s.date)}
      onDelete={() => {
        deleteSession(s.id);
        back();
      }}
    />
  );

  if (s.status === "done") {
    return (
      <main className="screen">
        <CompleteDetails session={s} day={dayTitle} onUndo={() => tick(s)} />
        {deleteRun}
        {sheet}
      </main>
    );
  }

  const h = headline(s);
  const shoe = shoeOf(s);
  const tipList = tips(s);
  const slot = slotLabel(s);

  return (
    <main className="screen">
      <Section first label="Session">
        <TitleBlock over={dayTitle}>
          {title(s)}
          {slot.toLowerCase() !== title(s).toLowerCase() && (
            <>
              {" · "}
              <span style={{ color: GREY }}>{slot}</span>
            </>
          )}
        </TitleBlock>
        <HeroNumber value={h.big} unit={h.unit} />
        <div style={{ marginTop: 40 }}>
          <SessionGraph session={s} />
        </div>
        <p style={{ margin: "24px 0", ...TYPE.body }}>{description(s)}</p>
        <Button kind="outline" onClick={() => tick(s)}>
          Mark as complete
        </Button>

        <div style={{ marginTop: 48 }}>
          <Heading right={`about ${formatKm(estimateKm(s))}km`}>Steps</Heading>
          <ol style={{ listStyle: "none", margin: "12px 0 0", padding: 0 }}>
            {steps(s).map((item, i, all) =>
              "repeat" in item ? (
                <li key={i} style={{ paddingTop: 16, borderTop: `1px solid ${DIVIDER}` }}>
                  <span style={{ ...TYPE.small, color: GREY }}>Repeat {item.repeat}×</span>
                  <ul style={{ listStyle: "none", margin: "12px 0 0", padding: "0 0 0 16px" }}>
                    {item.steps.map((st, j) => (
                      <StepRow key={j} step={st} last={i === all.length - 1 && j === item.steps.length - 1} />
                    ))}
                  </ul>
                </li>
              ) : (
                <StepRow key={i} step={item} last={i === all.length - 1} />
              ),
            )}
          </ol>
        </div>
      </Section>

      {tipList.length > 0 && (
        <Section label="Tips" band={false} style={{ paddingTop: 16 }}>
          <Heading>From your plan</Heading>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 12 }}>
            {tipList.map((t) => (
              <p key={t} style={{ margin: 0, ...TYPE.body }}>
                {t}
              </p>
            ))}
          </div>
        </Section>
      )}

      <Section label="Shoe" band={false} style={{ padding: "32px 24px 40px", background: SUBTLE }}>
        <span style={{ ...TYPE.body, color: GREY }}>Wear</span>
        <span style={{ ...TYPE.h20, marginTop: 4 }}>{shoe.full}</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={shoe.img} alt="" style={{ width: 240, height: 112, objectFit: "contain", alignSelf: "center", margin: "24px 0", display: "block" }} />
        <span style={{ ...TYPE.small, color: GREY }}>{shoe.line}</span>
      </Section>

      {deleteRun}
      {sheet}
    </main>
  );
}

function DeleteRun({ name, day, onDelete }: { name: string; day: string; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <Section label="Change this workout">
      <Button kind="danger" onClick={() => setAsking(true)}>
        Delete this run
      </Button>
      {asking && <ConfirmSheet over={name} right={day} title="Delete this run?" action="Delete run" onConfirm={onDelete} onClose={() => setAsking(false)} />}
    </Section>
  );
}

function StepRow({ step, last }: { step: Step; last?: boolean }) {
  return (
    <li style={{ display: "flex", alignItems: "center", gap: 16, padding: last ? "16px 0 0" : "16px 0", borderTop: `1px solid ${DIVIDER}` }}>
      <span aria-hidden="true" style={{ width: 4, height: 48, background: step.color, flexShrink: 0 }} />
      <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
        <span style={TYPE.bodyMedium}>{step.label}</span>
        <span style={{ ...TYPE.small, color: GREY }}>{step.sub}</span>
      </span>
      <span style={{ ...TYPE.bodyMedium, flexShrink: 0 }}>{step.right}</span>
    </li>
  );
}
