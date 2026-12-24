"use client";
// Settings: the Garmin connection, Export for Claude, and sign out.
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button, Section, TYPE } from "@/components/ui";
import { todayNZ } from "@/lib/dates";
import { buildExport, type AdjustmentRow } from "@/lib/export";
import { fetchStatus, GarminFetchError, type GarminError } from "@/lib/intervals";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { DANGER, GREY, LOOKS } from "@/lib/session";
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
  const { auth, signOut, sessions, gyms, activities, watchSync } = useStore();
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

  const dot = status.state === "connected" ? LOOKS.quality.color : status.state === "checking" ? LOOKS.easy.color : DANGER;
  const heading =
    status.state === "connected" ? "Connected" : status.state === "checking" ? "Checking…" : PROBLEM[status.error].title;
  const text =
    status.state === "connected"
      ? `Runs come from your watch through Garmin Connect and intervals.icu${status.name ? ` (signed in as ${status.name})` : ""}.${
          watchSync === "sent" ? " Planned runs up to the end of next week are sent to your watch." : watchSync === "failed" ? " Your planned runs couldn’t be sent to your watch. Close the app and open it again to retry." : ""
        }`
      : status.state === "checking"
        ? "Asking intervals.icu."
        : PROBLEM[status.error].text;

  return (
    <main className="screen">
      <Section first label="Garmin">
        <h1 style={{ margin: "0 0 32px", ...TYPE.h32 }}>Settings</h1>
        <Label>Garmin</Label>
        <h2 style={{ margin: "4px 0 8px", ...TYPE.h24, display: "flex", alignItems: "center", gap: 8 }}>
          <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 4, background: dot, flexShrink: 0 }} />
          {heading}
        </h2>
        <span role="status" style={{ ...TYPE.body, overflowWrap: "anywhere" }}>
          {text}
        </span>
        <Button kind="outline" onClick={check} disabled={status.state === "checking"} dim style={{ marginTop: 24 }}>
          Check connection
        </Button>
      </Section>

      <ExportCard sessions={sessions} gyms={gyms} activities={activities} signedIn={auth === "signed-in"} />

      <Section>
        {auth === "local" ? (
          <p style={{ margin: 0, ...TYPE.body, color: GREY }}>Your plan is saved on this device only, until the database is connected.</p>
        ) : (
          <Button
            kind="outline"
            onClick={async () => {
              await signOut();
              router.push("/");
            }}
          >
            Sign out
          </Button>
        )}
      </Section>
    </main>
  );
}

const Label = ({ children }: { children: string }) => <span style={{ ...TYPE.bodyMedium, color: GREY }}>{children}</span>;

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

  return (
    <Section label="Export for Claude">
      <Label>Export for Claude</Label>
      <h2 style={{ margin: "4px 0 8px", ...TYPE.h24 }}>Your plan and results</h2>
      <span style={TYPE.body}>The plan as it stands now, every run so far and any changes the plan has made, to paste into your running chat.</span>
      <div style={{ marginTop: 24, display: "flex", gap: 8 }}>
        <Button disabled={!ready} dim onClick={copy} style={{ flex: 1 }}>
          Copy
        </Button>
        <Button kind="outline" disabled={!ready} dim onClick={save} style={{ flex: 1 }}>
          Save as file
        </Button>
      </div>
      {note && (
        <span role="status" style={{ marginTop: 24, ...TYPE.small, color: GREY }}>
          {note}
        </span>
      )}
    </Section>
  );
}
