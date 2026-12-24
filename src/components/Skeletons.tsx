"use client";
// Loading screens for each tab: grey boxes the size and place of what's coming. The header and footer are the real ones.
// Shown only when a tapped screen is slow to arrive (useGreyBoxes), so a slow tap never looks like a missed one.
import type { CSSProperties, ReactNode } from "react";
import { PlanHeader } from "./PlanHeader";
import { PinnedTabs } from "./PinnedTabs";
import { Section, Segmented, TILE } from "./ui";
import { DIVIDER, SUBTLE } from "@/lib/session";

export function Box({ w, h, style }: { w: number | string; h: number; style?: CSSProperties }) {
  return <span className="skeleton" style={{ display: "block", width: w, maxWidth: "100%", height: h, borderRadius: 4, flexShrink: 0, ...style }} />;
}

const Col = ({ gap = 4, children, style }: { gap?: number; children: ReactNode; style?: CSSProperties }) => <div style={{ display: "flex", flexDirection: "column", gap, ...style }}>{children}</div>;
const Between = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", ...style }}>{children}</div>;

/** Tiles with three lines beside them, as on Home and in the week view. */
export function TileRows({ widths }: { widths: number[] }) {
  return (
    <Col gap={16}>
      {widths.map((w, i) => (
        <div key={i} style={{ display: "flex", gap: 16 }}>
          <Box w={TILE} h={TILE} />
          <Col>
            <Box w={48} h={20} />
            <Box w={w} h={24} />
            <Box w={40} h={20} />
          </Col>
        </div>
      ))}
    </Col>
  );
}

/** The week view's content, below the Plan switch. */
export function PlanWeekBody() {
  return (
    <div aria-busy="true" aria-label="Loading" style={{ padding: "12px 24px 48px" }}>
      <Col style={{ alignItems: "center" }}>
        <Box w={96} h={24} />
        <Box w={128} h={20} />
      </Col>
      <Between style={{ margin: "24px 0 22px" }}>
        <Box w={80} h={20} />
        <Box w={104} h={20} />
      </Between>
      <TileRows widths={[72, 40, 80, 112, 48, 72, 40]} />
    </div>
  );
}

/** The 16 week overview's content, below the Plan switch. */
export function PlanAllBody() {
  return (
    <div aria-busy="true" aria-label="Loading">
      {[0, 1].map((w) => (
        <div key={w} style={{ padding: w ? "32px 24px" : "0 24px 32px", borderTop: w ? `4px solid ${SUBTLE}` : 0 }}>
          <Col style={{ marginBottom: 20 }}>
            <Box w={72} h={24} />
            <Box w={160} h={20} />
          </Col>
          {[72, 40, 80, 112, 48, 72].map((n, i, all) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 16, padding: `${i ? 12 : 0}px 0 ${i < all.length - 1 ? 12 : 0}px`, borderTop: i ? `1px solid ${SUBTLE}` : 0 }}>
              <Box w={48} h={20} style={{ marginRight: 12 }} />
              <Col gap={2} style={{ flex: 1 }}>
                <Box w={n} h={24} />
                <Box w={n + 48} h={20} />
              </Col>
              <Box w={40} h={20} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** The whole Plan tab, for the moment after its tab is tapped. */
export function PlanWeekLoading() {
  return (
    <main className="screen" aria-busy="true" aria-label="Loading">
      <PlanHeader view="week" />
      <PlanWeekBody />
    </main>
  );
}

export function ActivitiesLoading() {
  return (
    <main className="screen" aria-busy="true" aria-label="Loading">
      <PinnedTabs gap={24}>
        <Segmented
          options={[
            { value: "all", label: "All" },
            { value: "runs", label: "Runs" },
            { value: "gym", label: "Gym" },
          ]}
          value="all"
          onChange={() => {}}
        />
      </PinnedTabs>
      <Col gap={16} style={{ padding: "0 24px 24px" }}>
        {[120, 96, 144].map((w, i) => (
          <Col key={i} gap={16} style={{ padding: 20, borderRadius: 8, background: SUBTLE }}>
            <Col>
              <Between>
                <Box w={88} h={20} />
                <Box w={72} h={20} />
              </Between>
              <Box w={w} h={24} />
            </Col>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
              {[0, 1, 2].map((j) => (
                <Col key={j}>
                  <Box w={56} h={22} />
                  <Box w={48} h={18} />
                </Col>
              ))}
            </div>
            <Box w="100%" h={40} />
          </Col>
        ))}
      </Col>
    </main>
  );
}

export function ProgressLoading() {
  return (
    <main className="screen" aria-busy="true" aria-label="Loading">
      <Section first style={{ paddingTop: 48 }}>
        <Between>
          <Box w={112} h={24} />
          <Box w={48} h={20} />
        </Between>
        <Box w={136} h={40} style={{ marginTop: 12 }} />
        <Col gap={8} style={{ marginTop: 16 }}>
          <Box w="100%" h={24} />
          <Box w="100%" h={24} />
          <Box w={176} h={24} />
        </Col>
        <Between style={{ marginTop: 40 }}>
          <Box w={56} h={20} />
          <Box w={88} h={20} />
        </Between>
        <Box w="100%" h={88} style={{ marginTop: 12 }} />
        <Box w={216} h={20} style={{ marginTop: 12 }} />
      </Section>
      <Section band={false} style={{ paddingTop: 16 }}>
        <Between>
          <Box w={72} h={24} />
          <Box w={48} h={20} />
        </Between>
        <div style={{ marginTop: 8 }}>
          {[80, 72, 88, 80, 104].map((w, i) => (
            <Between key={i} style={{ padding: "16px 0", borderTop: i ? `1px solid ${DIVIDER}` : 0 }}>
              <Col>
                <Box w={w} h={22} />
                <Box w={w + 80} h={18} />
              </Col>
              <Box w={40} h={24} />
            </Between>
          ))}
        </div>
      </Section>
    </main>
  );
}
