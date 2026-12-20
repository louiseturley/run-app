"use client";
// Settings isn't designed yet (see CLAUDE.md). For now: who's signed in, and sign out.
import { useRouter } from "next/navigation";
import { ChevronLeft, TopBar } from "@/components/ui";
import { GREY, INK } from "@/lib/session";
import { useStore } from "@/lib/store";

export default function Settings() {
  const router = useRouter();
  const { auth, signOut } = useStore();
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
      <p style={{ marginTop: 30, fontSize: 15, lineHeight: 1.45, color: GREY }}>
        Settings for your Garmin connection, shoes, race day and export come in a later stage.
      </p>
      {auth === "local" ? (
        <p style={{ fontSize: 15, lineHeight: 1.45, color: GREY }}>Your plan is saved on this device only, until the database is connected.</p>
      ) : (
        <button
          type="button"
          onClick={async () => {
            await signOut();
            router.push("/");
          }}
          style={{ marginTop: 12, height: 48, border: `1.5px solid ${INK}`, borderRadius: 999, background: "#FFFFFF", color: INK, fontSize: 15, fontWeight: 600 }}
        >
          Sign out
        </button>
      )}
    </main>
  );
}
