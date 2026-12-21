// Shown when the app first opens, while it checks the sign-in and loads the plan:
// the Today layout with grey boxes for words, like the workout details loading screen.

function Box({ w, h, r = 6, style }: { w: number | string; h: number; r?: number; style?: React.CSSProperties }) {
  return <span className="skeleton" style={{ display: "block", width: w, height: h, borderRadius: r, flexShrink: 0, ...style }} />;
}

export function AppLoading() {
  return (
    <main className="screen" aria-busy="true" aria-label="Loading">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Box w={34} h={34} r={17} />
        <Box w={22} h={22} r={11} />
      </div>
      <Box w={92} h={28} r={8} style={{ marginTop: 16 }} />

      <section style={{ display: "flex", flexDirection: "column", marginTop: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <Box w={120} h={13} />
          <Box w={44} h={13} />
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 14 }}>
          <Box w={220} h={76} r={12} />
          <Box w={52} h={52} r={26} />
        </div>
        <Box w="100%" h={48} r={8} style={{ marginTop: 34 }} />
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 20 }}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <Box w={i === 1 ? 96 : 58} h={28} r={8} />
              <Box w={i === 1 ? 110 : 62} h={11} />
            </div>
          ))}
        </div>
      </section>

      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 40, paddingTop: 0 }}>
        <Box w={70} h={13} />
        <Box w={64} h={13} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 14 }}>
        {[0, 1, 2, 3].map((i) => (
          <Box key={i} w="100%" h={52} r={20} />
        ))}
      </div>
    </main>
  );
}
