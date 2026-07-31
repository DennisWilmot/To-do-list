"use client";

import { useStore } from "@/lib/store";
import { round } from "@/lib/projection";
import Sheet, { sheetKicker, sheetTitle } from "./Sheet";

export default function CheckinSheet() {
  const { state, dispatch } = useStore();
  const { data, ui } = state;
  if (ui.checkinFor == null) return null;
  const g = data.goals.find((x) => x.id === ui.checkinFor);
  if (!g) return null;
  const valid = ui.checkinVal !== "" && !isNaN(parseFloat(ui.checkinVal));
  const remaining = data.goals.length - (data.checkedGoalIds?.includes(g.id) ? (data.checkedGoalIds?.length || 0) : (data.checkedGoalIds?.length || 0) + 1);

  return (
    <Sheet onClose={() => dispatch({ type: "cancelCheckin" })} accent="rgba(122,138,94,.3)">
      <div style={sheetKicker("var(--accent-2)")}>Weekly check-in</div>
      <div style={{ ...sheetTitle, marginBottom: 3 }}>{g.name}</div>
      <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16 }}>
        Last: {round(g.series[g.series.length - 1])} {g.unit} · Target: {round(g.target)} {g.unit}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, background: "var(--surface-3)", border: "1px solid rgba(255,255,255,.09)", borderRadius: 14, padding: "14px 16px", marginBottom: 18 }}>
        <input
          value={ui.checkinVal}
          onChange={(e) => dispatch({ type: "setCheckinVal", v: e.target.value })}
          inputMode="decimal"
          placeholder="0"
          autoFocus
          style={{ flex: 1, border: "none", outline: "none", background: "transparent", fontSize: 28, fontWeight: 800, color: "var(--text)" }}
        />
        <span style={{ fontSize: 15, color: "var(--muted)" }}>{g.unit}</span>
      </div>
      <button
        onClick={() => dispatch({ type: "confirmCheckin" })}
        disabled={!valid}
        style={{ width: "100%", padding: 15, background: "var(--accent-2)", border: "none", borderRadius: 999, fontSize: 16, fontWeight: 700, color: "#fff", opacity: valid ? 1 : 0.45, boxShadow: "0 8px 22px rgba(122,138,94,.3)" }}
      >
        {remaining > 0 ? `Log · ${remaining} goal${remaining === 1 ? "" : "s"} left` : "Log & unlock new to-dos"}
      </button>
    </Sheet>
  );
}
