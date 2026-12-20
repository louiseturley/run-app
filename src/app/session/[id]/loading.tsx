"use client";
// Shown the moment a workout is tapped, while its details load: the details layout with grey boxes for words.
import { useRouter } from "next/navigation";
import { ChevronLeft, TopBar } from "@/components/ui";
import { DIVIDER, INK } from "@/lib/session";

function Box({ w, h, r = 6, style }: { w: number | string; h: number; r?: number; style?: React.CSSProperties }) {
  return <span className="skeleton" style={{ display: "block", width: w, height: h, borderRadius: r, flexShrink: 0, ...style }} />;
}

export default function LoadingDetails() {
  const router = useRouter();
  return (
    <main className="screen" aria-busy="true" aria-label="Loading workout" style={{ paddingBottom: 140 }}>
      <TopBar
        left={
          <>
            <button
              type="button"
              onClick={() => router.back()}
              aria-label="Back"
              style={{ width: 32, height: 32, marginLeft: -8, border: 0, background: "transparent", color: INK, display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              <ChevronLeft />
            </button>
            <Box w={76} h={13} />
          </>
        }
        right={<Box w={70} h={13} />}
      />

      <section style={{ display: "flex", flexDirection: "column", marginTop: 30 }}>
        <Box w={56} h={24} r={999} style={{ marginBottom: 14 }} />
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <Box w={130} h={13} />
          <Box w={40} h={13} />
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginTop: 12 }}>
          <Box w={190} h={72} r={12} />
          <Box w={52} h={52} r={26} style={{ marginBottom: 6 }} />
        </div>
        <Box w="100%" h={48} r={8} style={{ marginTop: 28 }} />
        <Box w="92%" h={15} style={{ marginTop: 24 }} />
        <Box w="64%" h={15} style={{ marginTop: 8 }} />
      </section>

      <Box w="100%" h={132} r={22} style={{ marginTop: 28 }} />

      <section style={{ marginTop: 32 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
          <Box w={84} h={13} />
          <Box w={70} h={13} />
        </div>
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} style={{ display: "flex", gap: 14, padding: "14px 0", borderTop: `1px solid ${DIVIDER}` }}>
            <Box w={4} h={40} r={2} />
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8, paddingTop: 2 }}>
              <Box w={i % 2 ? 90 : 120} h={15} />
              <Box w={i % 2 ? 110 : 150} h={11} />
            </div>
            <Box w={44} h={15} style={{ marginTop: 2 }} />
          </div>
        ))}
        <div style={{ borderTop: `1px solid ${DIVIDER}` }} />
      </section>
    </main>
  );
}
