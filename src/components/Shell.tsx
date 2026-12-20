"use client";
// Wraps every screen: loads data, asks for sign-in when needed, shows the tab bar and save errors.
import { useEffect, useState, type ReactNode } from "react";
import { StoreProvider, useStore } from "@/lib/store";
import { ALLOWED_EMAIL, supabase } from "@/lib/supabase";
import { GREY, INK } from "@/lib/session";
import { TabBar } from "./ui";

export function Shell({ children }: { children: ReactNode }) {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return (
    <StoreProvider>
      <Gate>{children}</Gate>
    </StoreProvider>
  );
}

function Gate({ children }: { children: ReactNode }) {
  const { auth, ready, error, clearError } = useStore();

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(clearError, 5000);
    return () => clearTimeout(t);
  }, [error, clearError]);

  if (!ready || auth === "loading") return <div className="screen" />;
  if (auth === "signed-out") return <SignIn />;
  return (
    <>
      {children}
      <TabBar />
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
  background: "#F2F3F0",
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

/** Sign in with a 6-digit code from email. A code works inside the home-screen app, where links in emails don't. */
function SignIn() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const send = async () => {
    const e = email.trim().toLowerCase();
    if (ALLOWED_EMAIL && e !== ALLOWED_EMAIL) {
      setMsg("That email can’t sign in to this app.");
      return;
    }
    setBusy(true);
    setMsg(null);
    const { error } = await supabase().auth.signInWithOtp({
      email: e,
      options: { shouldCreateUser: true, emailRedirectTo: window.location.origin },
    });
    setBusy(false);
    if (error) setMsg(error.message);
    else setStep("code");
  };

  const verify = async () => {
    setBusy(true);
    setMsg(null);
    const { error } = await supabase().auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: "email" });
    setBusy(false);
    if (error) setMsg("That code didn’t work. Check it, or send a new one.");
  };

  return (
    <div className="screen" style={{ justifyContent: "center", gap: 14, paddingBottom: 80 }}>
      <span style={{ fontSize: 30, lineHeight: 1.1, letterSpacing: "-0.04em" }}>Sign in</span>
      {step === "email" ? (
        <>
          <span style={{ fontSize: 15, lineHeight: 1.45, color: GREY }}>We’ll email you a code.</span>
          <input type="email" autoComplete="email" inputMode="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} style={field} />
          <button type="button" disabled={busy || !email} onClick={send} style={{ ...primary, opacity: busy || !email ? 0.5 : 1 }}>
            Send code
          </button>
        </>
      ) : (
        <>
          <span style={{ fontSize: 15, lineHeight: 1.45, color: GREY }}>Type the code from the email we just sent to {email}.</span>
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="Code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
            style={{ ...field, fontSize: 24, letterSpacing: "0.2em" }}
          />
          <button type="button" disabled={busy || code.length < 6} onClick={verify} style={{ ...primary, opacity: busy || code.length < 6 ? 0.5 : 1 }}>
            Sign in
          </button>
          <button type="button" onClick={() => setStep("email")} style={{ height: 44, border: 0, background: "transparent", color: GREY, fontSize: 15, fontWeight: 500 }}>
            Use a different email
          </button>
        </>
      )}
      {msg && <span style={{ fontSize: 14, color: "#B3261E" }}>{msg}</span>}
    </div>
  );
}
