"use client";
// Settings isn't designed yet (see CLAUDE.md). For now: the Garmin connection, Export for Claude, and sign out.
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, TopBar } from "@/components/ui";
import { todayNZ } from "@/lib/dates";
import { buildExport, type AdjustmentRow } from "@/lib/export";
import { fetchStatus, GarminFetchError, type GarminError } from "@/lib/intervals";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { DIVIDER, GREY, INK } from "@/lib/session";
import { useStore } from "@/lib/store";

type Status = { state: "checking" } | { state: "connected"; name?: string | null } | { state: "problem"; error: GarminError };

const PROBLEM: Record<GarminError, { title: string; text: string }> = {
  not_configured: {
    title: "Not connected yet",
    text: "Add INTERVALS_ATHLETE_ID and INTERVALS_API_KEY in Vercel (Settings, Environment Variables), then redeploy.",
  },
  bad_key: { title: "Key not accepted", text: "intervals.icu turned down the API key or athlete ID. Check both in Vercel, then redeploy." },
  unreachable: { title: "Couldn’t reach intervals.icu", text: "It may be down for a moment. Try again shortly." },
  offline: { title: "You’re offline", text: "Check again once you have signal." },
  not_signed_in: { title: "Signed out", text: "Sign in again to check your Garmin." },
};

export default function Settings() {
  const router = useRouter();
  const { auth, signOut, sessions, gyms, activities } = useStore();
  const [status, setStatus] = useState<Status>({ state: "checking" });

  const check = useCallback(async () => {
    setStatus({ state: "checking" });
    try {
      const r = await fetchStatus();
      setStatus(r.connected ? { state: "connected", name: r.name } : { state: "problem", error: r.error ?? "unreachable" });
    } catch (e) {
      setStatus({ state: "problem", error: e instanceof GarminFetchError ? e.code : "unreachable" });
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  const dot = status.state === "connected" ? "#00C9B7" : status.state === "checking" ? "#8F98FF" : "#B3261E";
  const heading =
    status.state === "connected" ? "Connected" : status.state === "checking" ? "Checking…" : PROBLEM[status.error].title;
  const text =
    status.state === "connected"
      ? `Runs come from your watch through Garmin Connect and intervals.icu${status.name ? ` (signed in as ${status.name})` : ""}.`
      : status.state === "checking"
        ? "Asking intervals.icu."
        : PROBLEM[status.error].text;

  return (
    <main className="screen">
      <TopBar
        left={
          <>
            <button
              type="button"
              aria-label="Back"
              onClick={() => router.push("/")}
              style={{ width: 32, height: 32, marginLeft: -8, border: 0, background: "transparent", color: INK, display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              <ChevronLeft />
            </button>
            Settings
          </>
        }
      />

      <section aria-label="Garmin" style={{ marginTop: 24, padding: 18, borderRadius: 22, background: "#F4F5F2", display: "flex", flexDirection: "column", gap: 6 }}>
        <span style={{ fontSize: 13, color: GREY }}>Garmin</span>
        <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 24, lineHeight: 1.15, letterSpacing: "-0.03em" }}>
          <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: 5, background: dot, flexShrink: 0 }} />
          {heading}
        </span>
        <span role="status" style={{ fontSize: 14, lineHeight: 1.4, color: GREY }}>
          {text}
        </span>
        <button
          type="button"
          onClick={check}
          disabled={status.state === "checking"}
          style={{
            marginTop: 12,
            alignSelf: "flex-start",
            height: 44,
            padding: "0 18px",
            border: `1.5px solid ${INK}`,
            borderRadius: 999,
            background: "transparent",
            color: INK,
            fontSize: 14,
            fontWeight: 600,
            opacity: status.state === "checking" ? 0.5 : 1,
          }}
        >
          Check connection
        </button>
      </section>

      <ExportCard sessions={sessions} gyms={gyms} activities={activities} signedIn={auth === "signed-in"} />

      <div style={{ marginTop: 28, paddingTop: 20, borderTop: `1px solid ${DIVIDER}`, display: "flex", flexDirection: "column" }}>
        {auth === "local" ? (
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.45, color: GREY }}>Your plan is saved on this device only, until the database is connected.</p>
        ) : (
          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.push("/");
            }}
            style={{ height: 48, border: `1.5px solid ${INK}`, borderRadius: 999, background: "#FFFFFF", color: INK, fontSize: 15, fontWeight: 600 }}
          >
            Sign out
          </button>
        )}
      </div>
    </main>
  );
}

type ExportProps = Pick<ReturnType<typeof useStore>, "sessions" | "gyms" | "activities"> & { signedIn: boolean };

/** Export for Claude: copies the plan, results and change log as markdown (with JSON), or saves it as a file. */
function ExportCard({ sessions, gyms, activities, signedIn }: ExportProps) {
  const [adjustments, setAdjustments] = useState<AdjustmentRow[] | null>(null);
  const [note, setNote] = useState<string | null>(null);

  // The change log is read when Settings opens, so Copy can run straight from the tap (iPhone needs that).
  useEffect(() => {
    if (!signedIn || !supabaseConfigured) {
      setAdjustments([]);
      return;
    }
    supabase()
      .from("adjustments")
      .select("rule_id, summary, change, created_at")
      .order("created_at")
      .then(({ data, error }) => setAdjustments(error ? [] : ((data ?? []) as AdjustmentRow[])));
  }, [signedIn]);

  const build = () => buildExport({ sessions, gyms, activities, adjustments: adjustments ?? [], today: todayNZ() });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(build().markdown);
      setNote("Copied. Paste it into your running chat.");
    } catch {
      setNote("Couldn’t copy. Try Save as file instead.");
    }
  };

  const save = async () => {
    const { markdown, filename } = build();
    const file = new File([markdown], filename, { type: "text/markdown" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
      } catch {
        // Closing the share sheet isn't a problem.
      }
      return;
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ready = adjustments !== null && sessions.length > 0;
  const button = (primary: boolean): React.CSSProperties => ({
    flex: 1,
    height: 44,
    padding: "0 18px",
    border: `1.5px solid ${INK}`,
    borderRadius: 999,
    background: primary ? INK : "transparent",
    color: primary ? "#FFFFFF" : INK,
    fontSize: 14,
    fontWeight: 600,
    opacity: ready ? 1 : 0.5,
  });

  return (
    <section aria-label="Export for Claude" style={{ marginTop: 12, padding: 18, borderRadius: 22, background: "#F4F5F2", display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 13, color: GREY }}>Export for Claude</span>
      <span style={{ fontSize: 24, lineHeight: 1.15, letterSpacing: "-0.03em" }}>Your plan and results</span>
      <span style={{ fontSize: 14, lineHeight: 1.4, color: GREY }}>The plan as it stands now, every run so far and any changes the plan has made, to paste into your running chat.</span>
      <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
        <button type="button" className="press" disabled={!ready} onClick={copy} style={button(true)}>
          Copy
        </button>
        <button type="button" className="press" disabled={!ready} onClick={save} style={button(false)}>
          Save as file
        </button>
      </div>
      {note && (
        <span role="status" style={{ marginTop: 6, fontSize: 14, lineHeight: 1.4, color: GREY }}>
          {note}
        </span>
      )}
    </section>
  );
}
