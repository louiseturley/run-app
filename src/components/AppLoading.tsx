"use client";
// Shown when the app is slow to open, while it checks the sign-in and loads the plan:
// Home's layout with grey boxes for words. The header itself is real (drawn by the Shell).
import { Box, TileRows } from "./Skeletons";
import { Section } from "./ui";

export function AppLoading() {
  return (
    <main className="screen" aria-busy="true" aria-label="Loading">
      <Section first>
        <Box w={64} h={24} />
        <Box w={176} h={28} style={{ marginTop: 4 }} />
        <Box w={272} h={80} style={{ marginTop: 24 }} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", margin: "28px 0 40px" }}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <Box w={64} h={28} />
              <Box w={72} h={20} />
            </div>
          ))}
        </div>
        <Box w="100%" h={105} />
      </Section>
      <Section>
        <Box w={96} h={24} />
        <Box w={148} h={20} style={{ marginTop: 12, marginBottom: 24 }} />
        <TileRows widths={[112, 72, 96, 120]} />
      </Section>
    </main>
  );
}
