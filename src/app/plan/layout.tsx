"use client";
// Shared by the week view and the 16 week overview. The top bar and switch stay put;
// only the content below changes. If the other view takes a moment, its grey boxes show below the switch.
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { PlanHeader, type PlanView } from "@/components/PlanHeader";
import { PlanAllBody, PlanWeekBody } from "@/components/Skeletons";

/** Wait this long before showing grey boxes. Most screens arrive sooner, and then the boxes never show. */
const SKELETON_DELAY_MS = 250;

export default function PlanLayout({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const view: PlanView = path.startsWith("/plan/all") ? "all" : "week";
  // The switch moves at once, before the other view has arrived.
  const [want, setWant] = useState<PlanView>(view);
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    setWant(view);
    setWaiting(false);
  }, [view]);
  useEffect(() => {
    if (want === view) return;
    const t = setTimeout(() => {
      setWaiting(true);
      window.scrollTo(0, 0);
    }, SKELETON_DELAY_MS);
    return () => clearTimeout(t);
  }, [want, view]);

  // The week view opens at the top (the overview places itself on this week). Before paint, so it doesn't jump.
  useLayoutEffect(() => {
    if (view === "week") window.scrollTo(0, 0);
  }, [view]);

  // How tall the pinned top is, so the overview can pin its week count just under it.
  const main = useRef<HTMLElement>(null);
  const head = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = head.current;
    if (!el || !main.current) return;
    const set = () => main.current?.style.setProperty("--plan-head", `${el.getBoundingClientRect().height}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const showBoxes = waiting && want !== view;
  return (
    <main ref={main} className="screen" style={view === "all" ? { paddingBottom: 0 } : { touchAction: "pan-y" }}>
      <PlanHeader
        view={want}
        headRef={head}
        onChange={(v) => {
          if (v === want) return;
          setWant(v);
          router.replace(v === "week" ? "/plan" : "/plan/all", { scroll: false });
        }}
      />
      {showBoxes && <div className="boxes-in">{want === "all" ? <PlanAllBody /> : <PlanWeekBody />}</div>}
      <div style={{ display: showBoxes ? "none" : "contents" }}>{children}</div>
    </main>
  );
}
