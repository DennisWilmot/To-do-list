"use client";

import { useStore } from "@/lib/store";
import type { Tab } from "@/lib/types";

export default function TabBar() {
  const { state, dispatch } = useStore();
  const tab = state.ui.tab;
  const col = (t: Tab) => (tab === t ? "#e08a5a" : "#7a6c5e");
  const go = (t: Tab) => dispatch({ type: "setTab", tab: t });

  return (
    <div
      className="app-tab-bar"
      style={{
        flex: "none",
        height: "calc(72px + env(safe-area-inset-bottom))",
        paddingBottom: "env(safe-area-inset-bottom)",
        background: "rgba(27,21,18,.86)",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        borderTop: "1px solid rgba(255,255,255,.08)",
        display: "flex",
        paddingTop: 8,
      }}
    >
      <button onClick={() => go("today")} style={tabBtn(col("today"))}>
        <span style={{ width: 19, height: 19, border: "2px solid currentColor", borderRadius: "50%" }} />
        <span style={label}>Today</span>
      </button>
      <button onClick={() => go("goals")} style={tabBtn(col("goals"))}>
        <span style={{ width: 17, height: 17, border: "2px solid currentColor", transform: "rotate(45deg)" }} />
        <span style={label}>Goals</span>
      </button>
      <button onClick={() => tab === "notes" ? go("notes") : dispatch({ type: "openNotes" })} style={tabBtn(col("notes"))}>
        <span style={{ width: 17, height: 19, border: "2px solid currentColor", borderRadius: 3, position: "relative" }}>
          <span style={{ position: "absolute", left: 3, right: 3, top: 4, height: 2, background: "currentColor", boxShadow: "0 4px 0 currentColor, 0 8px 0 currentColor" }} />
        </span>
        <span style={label}>Notes</span>
      </button>
      <button onClick={() => go("insights")} style={tabBtn(col("insights"))}>
        <span style={{ display: "flex", gap: 2.5, alignItems: "flex-end", height: 18 }}>
          <span style={{ width: 3.5, height: 9, background: "currentColor", borderRadius: 2 }} />
          <span style={{ width: 3.5, height: 16, background: "currentColor", borderRadius: 2 }} />
          <span style={{ width: 3.5, height: 12, background: "currentColor", borderRadius: 2 }} />
        </span>
        <span style={label}>Insights</span>
      </button>
    </div>
  );
}

const tabBtn = (color: string): React.CSSProperties => ({
  flex: 1,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 4,
  background: "none",
  border: "none",
  color,
});

const label: React.CSSProperties = { fontSize: 10.5, fontWeight: 600 };
