"use client";
// Workout details: what to run, step by step, and which shoes. Once done, what was run against the plan.
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CompleteDetails } from "@/components/CompleteDetails";
import { useRunTick } from "@/components/LogRunSheet";
import { ChevronLeft, HeadPill, SessionScale, TickButton, TopBar } from "@/components/ui";
import { formatDay, todayNZ } from "@/lib/dates";
import { TOTAL_WEEKS, weekOf } from "@/lib/plan";
import {
  DIVIDER,
  GREY,
  INK,
  description,
  estimateKm,
  formatKm,
  headline,
  lookOf,
  minutes,
  shoeOf,
  slotLabel,
  steps,
  tips,
  title,
  type Step,
} from "@/lib/session";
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
        <TopBar left={<BackButton onClick={back} />} />
        <p style={{ marginTop: 30, fontSize: 17 }}>This workout isn’t in your plan any more.</p>
        <Link href="/" style={{ fontSize: 15, fontWeight: 600 }}>
          Back to today
        </Link>
      </main>
    );
  }

  const week = weekOf(s.date);
  const current = weekOf(today);
  const done = s.status === "done";
  const pill = done
    ? "Complete"
    : s.date === today
      ? "Today"
      : week === current
        ? s.date < today
          ? "Earlier this week"
          : "This week"
        : week === current + 1
          ? "Next week"
          : week === current - 1
            ? "Last week"
            : `Week ${week}`;
  const h = headline(s);
  const look = lookOf(s);
  const shoe = shoeOf(s);
  const tipList = tips(s);

  if (done) {
    return (
      <main className="screen" style={{ paddingBottom: 140 }}>
        <TopBar
          left={
            <>
              <BackButton onClick={back} />
              {formatDay(s.date)}
            </>
          }
          right={`Week ${week} / ${TOTAL_WEEKS}`}
        />
        <CompleteDetails session={s} onTick={() => tick(s)} />
        {s.source === "manual" && <DeleteRun onDelete={() => { deleteSession(s.id); back(); }} />}
        {sheet}
      </main>
    );
  }

  return (
    <main className="screen" style={{ paddingBottom: 140 }}>
      <TopBar
        left={
          <>
            <BackButton onClick={back} />
            {formatDay(s.date)}
          </>
        }
        right={`Week ${week} / ${TOTAL_WEEKS}`}
      />

      <section aria-label="Session" style={{ display: "flex", flexDirection: "column", marginTop: 30 }}>
        <HeadPill>{pill}</HeadPill>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 500, color: GREY }}>
          <span>
            <span style={{ color: INK, fontWeight: 600 }}>{title(s)}</span> · {slotLabel(s)}
          </span>
          {s.slot !== "race" && <span>{minutes(s)}min</span>}
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginTop: 8 }}>
          <h1 style={{ margin: 0, fontSize: h.big.length >= 6 ? 70 : 84, lineHeight: 0.95, fontWeight: 400, letterSpacing: "-0.065em" }}>
            {h.big}
            <span style={{ fontSize: 24, letterSpacing: "-0.02em", marginLeft: 4 }}>{h.unit}</span>
          </h1>
          <TickButton done={done} color={look.color} onClick={() => tick(s)} label={title(s).toLowerCase()} style={{ marginBottom: 6 }} />
        </div>
        <SessionScale session={s} marginTop={28} />
        <p style={{ margin: "22px 0 0", fontSize: 16, lineHeight: 1.4, letterSpacing: "-0.01em" }}>{description(s)}</p>
      </section>

      <section aria-label="Shoe" style={{ marginTop: 28, display: "flex", alignItems: "center", gap: 16, padding: 16, borderRadius: 22, background: shoe.bg }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={shoe.img} alt={shoe.full} style={{ width: 104, height: "auto", flexShrink: 0, margin: "0 12px 0 4px", display: "block" }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
          <span style={{ fontSize: 13, color: GREY }}>Wear</span>
          <span style={{ fontSize: 22, letterSpacing: "-0.03em" }}>{shoe.short}</span>
          <span style={{ fontSize: 13, color: GREY }}>{shoe.line}</span>
        </div>
      </section>

      <section aria-label="Steps" style={{ marginTop: 32 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
          <span>Step by step</span>
          <span style={{ color: GREY, fontWeight: 500 }}>about {formatKm(estimateKm(s))}km</span>
        </div>
        <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {steps(s).map((item, i) =>
            "repeat" in item ? (
              <li key={i} style={{ padding: "14px 0 4px", borderTop: `1px solid ${DIVIDER}` }}>
                <span style={{ display: "inline-block", fontSize: 13, fontWeight: 600, color: GREY }}>
                  Repeat {item.repeat}×
                </span>
                <ul style={{ listStyle: "none", margin: "4px 0 0", padding: "0 0 0 14px" }}>
                  {item.steps.map((st, j) => (
                    <StepRow key={j} step={st} />
                  ))}
                </ul>
              </li>
            ) : (
              <StepRow key={i} step={item} />
            ),
          )}
        </ol>
        <div style={{ borderTop: `1px solid ${DIVIDER}` }} />
      </section>

      {tipList.length > 0 && (
        <section aria-label="Tips" style={{ marginTop: 28, display: "flex", flexDirection: "column", gap: 10 }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>From your plan</span>
          {/* The first tip reads darker, the rest grey. */}
          {tipList.map((t, i) => (
            <p key={t} style={{ margin: 0, fontSize: 15, lineHeight: 1.45, color: i === 0 ? INK : GREY }}>
              {t}
            </p>
          ))}
        </section>
      )}

      {s.source === "manual" && <DeleteRun onDelete={() => { deleteSession(s.id); back(); }} />}
      {sheet}
    </main>
  );
}

function DeleteRun({ onDelete }: { onDelete: () => void }) {
  return (
    <section aria-label="Change this workout" style={{ marginTop: 32, paddingTop: 20, borderTop: `1px solid ${DIVIDER}`, display: "flex", flexDirection: "column", gap: 8 }}>
      <button
        type="button"
        onClick={() => {
          if (confirm("Delete this run?")) onDelete();
        }}
        style={{ height: 48, border: "1.5px solid #B3261E", borderRadius: 999, background: "#FFFFFF", color: "#B3261E", fontSize: 15, fontWeight: 600 }}
      >
        Delete this run
      </button>
    </section>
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

function StepRow({ step }: { step: Step }) {
  return (
    <li style={{ display: "flex", gap: 14, padding: "14px 0", borderTop: `1px solid ${DIVIDER}` }}>
      <span aria-hidden="true" style={{ width: 3, borderRadius: 2, background: step.color, flexShrink: 0 }} />
      <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
        <span style={{ fontSize: 16, fontWeight: 600, letterSpacing: "-0.01em" }}>{step.label}</span>
        <span style={{ fontSize: 14, color: GREY }}>{step.sub}</span>
      </span>
      <span style={{ fontSize: 16, fontWeight: 500, fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{step.right}</span>
    </li>
  );
}
