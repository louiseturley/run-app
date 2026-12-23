"use client";
// Wraps every screen: loads data, asks for sign-in when needed, shows the tab bar and save errors.
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { StoreProvider, useStore } from "@/lib/store";
import { ALLOWED_EMAIL, supabase } from "@/lib/supabase";
import { GREY, INK, FIELD_BG } from "@/lib/session";
import { AppLoading } from "./AppLoading";
import { Fade } from "./Fade";
import { ActivitiesLoading, PlanWeekLoading, ProgressLoading } from "./Skeletons";
import { AppHeader, TabBar } from "./ui";
import { useGreyBoxes, useSlow } from "./useGreyBoxes";

export function Shell({ children }: { children: ReactNode }) {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    // iPhone only shows the pressed look (:active) on pages that listen for touches.
    const noop = () => {};
    document.addEventListener("touchstart", noop, { passive: true });
    return () => document.removeEventListener("touchstart", noop);
  }, []);
  return (
    <StoreProvider>
      <Gate>{children}</Gate>
    </StoreProvider>
  );
}

/** Each tab's grey boxes, shown the moment its tab is tapped. */
const TAB_LOADING: Record<string, ComponentType> = {
  "/": AppLoading,
  "/plan": PlanWeekLoading,
  "/activities": ActivitiesLoading,
  "/progress": ProgressLoading,
};

/**
 * The header, drawn once for the whole app so it never blinks between screens: LT and the cog on the tabs,
 * a round back button on workout details, gym details and Settings (which has no cog). It stays
 * fixed at the top on every screen, white to the screen edges, with the page scrolling under it.
 */
function SharedHeader() {
  const path = usePathname();
  const router = useRouter();
  const settings = path.startsWith("/settings");
  const inner = settings || path.startsWith("/session/") || path.startsWith("/gym/");
  const back = () => (settings || window.history.length <= 1 ? router.push("/") : router.back());
  return (
    <div style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 22, background: "#FFFFFF", transform: "translateZ(0)" }}>
      <div style={{ maxWidth: 430, margin: "0 auto", padding: "var(--top-gap) 24px 12px" }}>
        <AppHeader onBack={inner ? back : undefined} cog={!settings} />
      </div>
      {/* On Plan and Activities the tabs are fixed under this, so any fade goes below them instead. */}
      {!path.startsWith("/plan") && !path.startsWith("/activities") && <Fade />}
    </div>
  );
}

function Gate({ children }: { children: ReactNode }) {
  const { auth, ready, error, clearError, sessions, gyms } = useStore();
  const router = useRouter();
  const path = usePathname();

  // A tapped tab whose screen hasn't arrived yet: the page goes blank at once, and only if it's slow do its grey boxes stand in for it.
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => setPending(null), [path]);
  const boxes = useGreyBoxes(pending ?? path, path);
  // Which tab's boxes: still the tapped one for the moment they stay on after its screen arrives.
  const boxesFor = useRef<string | null>(null);
  if (pending) boxesFor.current = pending;
  const Waiting = boxes === "boxes" && boxesFor.current ? TAB_LOADING[boxesFor.current] : null;

  // Once signed in, quietly fetch every screen in the background, so the first tap on a tab or
  // a workout doesn't wait for that screen to download. One workout is enough: they share a screen.
  const signedIn = auth === "signed-in";
  const anySession = sessions[0]?.id;
  const anyGym = gyms[0]?.id;
  useEffect(() => {
    if (!signedIn) return;
    const t = setTimeout(() => {
      for (const href of ["/", "/plan", "/plan/all", "/activities", "/progress", "/settings"]) router.prefetch(href);
      if (anySession) router.prefetch(`/session/${anySession}`);
      if (anyGym) router.prefetch(`/gym/${anyGym}`);
    }, 1000);
    return () => clearTimeout(t);
  }, [signedIn, anySession, anyGym, router]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(clearError, 5000);
    return () => clearTimeout(t);
  }, [error, clearError]);

  // The very first time on a phone there's no saved copy yet, so wait for the plan to arrive too.
  const waitingForPlan = auth === "signed-in" && sessions.length === 0 && !error;
  const opening = !ready || auth === "loading" || waitingForPlan;
  const slowOpen = useSlow(opening);
  if (auth === "signed-out") return <SignIn />;
  if (opening)
    return (
      <>
        <SharedHeader />
        {/* White while the app opens; the grey boxes only if it takes more than a second. */}
        {slowOpen && (
          <div className="boxes-in">
            <AppLoading />
          </div>
        )}
      </>
    );
  return (
    <>
      <SharedHeader />
      {Waiting && (
        <div className="boxes-in">
          <Waiting />
        </div>
      )}
      {/* Kept, but hidden, while the grey boxes show, so the screen on its way isn't interrupted. */}
      <div style={{ display: boxes === "screen" ? "contents" : "none" }}>{children}</div>
      <TabBar onTap={setPending} />
      {error && (
        <div
          role="status"
          onClick={clearError}
          className="fade-in"
          style={{
            position: "fixed",
            left: 20,
            right: 20,
            maxWidth: 390,
            margin: "0 auto",
            bottom: "calc(max(22px, env(safe-area-inset-bottom)) + 84px)",
            zIndex: 60,
            padding: "12px 16px",
            borderRadius: 16,
            background: INK,
            color: "#FFFFFF",
            fontSize: 14,
            lineHeight: 1.4,
          }}
        >
          {error}
        </div>
      )}
    </>
  );
}

const field = {
  height: 54,
  border: 0,
  borderRadius: 16,
  padding: "0 16px",
  background: FIELD_BG,
  fontSize: 17,
  color: INK,
  outline: "none",
} as const;

const primary = {
  height: 54,
  border: 0,
  borderRadius: 999,
  background: INK,
  color: "#FFFFFF",
  fontSize: 16,
  fontWeight: 600,
} as const;

/** Sign in with email and password. The first time, "Create my account" sets the password. */
function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"sign-in" | "create">("sign-in");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const submit = async () => {
    const e = email.trim().toLowerCase();
    if (ALLOWED_EMAIL && e !== ALLOWED_EMAIL) {
      setMsg("That email can’t sign in to this app.");
      return;
    }
    setBusy(true);
    setMsg(null);
    const db = supabase();
    const { data, error } =
      mode === "create" ? await db.auth.signUp({ email: e, password }) : await db.auth.signInWithPassword({ email: e, password });
    setBusy(false);
    if (error) {
      setMsg(mode === "create" ? error.message : "That email and password don’t match.");
    } else if (mode === "create" && !data.session) {
      setMsg("Account made, but Supabase wants the email confirmed first. Turn off “Confirm email” in Supabase, or click the link in the email.");
    }
  };

  const ready = email.length > 3 && password.length >= 8;

  return (
    <div className="screen" style={{ justifyContent: "center", gap: 14, paddingBottom: 80 }}>
      <span style={{ fontSize: 30, lineHeight: 1.1, fontWeight: "var(--display-weight)", letterSpacing: "-0.04em" }}>{mode === "create" ? "Create your account" : "Sign in"}</span>
      {mode === "create" && <span style={{ fontSize: 15, lineHeight: 1.45, color: GREY }}>Choose a password of 8 characters or more.</span>}
      <input type="email" autoComplete="email" inputMode="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} style={field} />
      <input
        type="password"
        autoComplete={mode === "create" ? "new-password" : "current-password"}
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && ready && submit()}
        style={field}
      />
      <button type="button" disabled={busy || !ready} onClick={submit} style={{ ...primary, opacity: busy || !ready ? 0.5 : 1 }}>
        {mode === "create" ? "Create my account" : "Sign in"}
      </button>
      <button
        type="button"
        onClick={() => {
          setMode(mode === "create" ? "sign-in" : "create");
          setMsg(null);
        }}
        style={{ height: 44, border: 0, background: "transparent", color: GREY, fontSize: 15, fontWeight: 500 }}
      >
        {mode === "create" ? "I already have an account" : "First time? Create your account"}
      </button>
      {msg && <span style={{ fontSize: 14, lineHeight: 1.4, color: "#B3261E" }}>{msg}</span>}
    </div>
  );
}
