"use client";

import { useStore } from "@/lib/store";
import { glow, unColor } from "@/lib/theme";
import { CARE_BUCKET_ID } from "@/lib/types";
import Sheet, { sheetKicker, sheetTitle } from "./Sheet";

export default function MapSheet() {
  const { state, dispatch } = useStore();
  const { data, ui } = state;
  if (ui.mapFor == null) return null;
  const text = data.todos.find((t) => t.id === ui.mapFor)?.text || "";
  const un = unColor();

  return (
    <Sheet onClose={() => dispatch({ type: "cancelMap" })}>
      <div style={sheetKicker("var(--muted)")}>Tie it to a goal</div>
      <div style={sheetTitle}>&quot;{text}&quot;</div>
      <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16 }}>Which outcome does this move forward?</div>
      {data.goals.map((g) => (
        <button
          key={g.id}
          onClick={() => dispatch({ type: "pickGoal", goalId: g.id })}
          style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "14px 15px", marginBottom: 9, background: "var(--surface-3)", border: "1px solid rgba(255,255,255,.09)", borderRadius: 14, textAlign: "left" }}
        >
          <span style={{ width: 12, height: 12, borderRadius: "50%", background: g.color, flex: "none", boxShadow: `0 0 9px ${glow(g.color)}` }} />
          <span style={{ flex: 1, fontSize: 15.5, fontWeight: 500, color: "var(--text)" }}>{g.name}</span>
          <span style={{ fontSize: 19, color: "var(--faint)" }}>›</span>
        </button>
      ))}
      <button
        onClick={() => dispatch({ type: "pickGoal", goalId: CARE_BUCKET_ID })}
        style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "14px 15px", marginBottom: 9, background: "rgba(185,132,151,.1)", border: "1px solid rgba(185,132,151,.35)", borderRadius: 14, textAlign: "left" }}
      >
        <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#b98497", flex: "none", boxShadow: "0 0 9px rgba(185,132,151,.45)" }} />
        <span style={{ flex: 1 }}>
          <span style={{ fontSize: 15.5, fontWeight: 600, color: "#d9a9ba" }}>Care</span>
          <br />
          <span style={{ fontSize: 11.5, color: "var(--muted)" }}>Personal admin and life maintenance</span>
        </span>
        <span style={{ fontSize: 19, color: "var(--faint)" }}>›</span>
      </button>
      <button
        onClick={() => dispatch({ type: "pickGoal", goalId: null })}
        style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "14px 15px", marginTop: 4, background: un + "18", border: `1px solid ${un}55`, borderRadius: 14, textAlign: "left" }}
      >
        <span style={{ width: 12, height: 12, borderRadius: "50%", background: un, flex: "none" }} />
        <span style={{ flex: 1 }}>
          <span style={{ fontSize: 15.5, fontWeight: 500, color: un }}>Not tied to a goal</span>
          <br />
          <span style={{ fontSize: 11.5, color: "#9a8a7a" }}>Anything that doesn&apos;t fit elsewhere</span>
        </span>
      </button>
    </Sheet>
  );
}
