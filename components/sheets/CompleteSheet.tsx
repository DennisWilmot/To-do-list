"use client";

import { useStore } from "@/lib/store";
import { fmt } from "@/lib/projection";
import Sheet, { sheetKicker, sheetTitle } from "./Sheet";

const CHIPS: [number, string][] = [
  [5, "<5m"], [15, "15m"], [30, "30m"], [60, "1h"], [120, "2h"], [180, "3h+"],
];

export default function CompleteSheet() {
  const { state, dispatch } = useStore();
  const { data, ui } = state;
  if (ui.completeFor == null) return null;
  const text = data.todos.find((t) => t.id === ui.completeFor)?.text || "";

  return (
    <Sheet onClose={() => dispatch({ type: "cancelComplete" })}>
      <div style={sheetKicker("var(--accent-2)")}>Task closed</div>
      <div style={{ ...sheetTitle, marginBottom: 16 }}>How much time did &quot;{text}&quot; take?</div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 9, marginBottom: 16 }}>
        {CHIPS.map(([m, label]) => {
          const on = ui.timeMin === m;
          return (
            <button
              key={m}
              onClick={() => dispatch({ type: "setTime", m })}
              style={{ padding: "10px 16px", borderRadius: 999, fontSize: 14.5, fontWeight: 600, border: `1.5px solid ${on ? "var(--accent)" : "rgba(255,255,255,.14)"}`, background: on ? "var(--accent)" : "var(--surface-3)", color: on ? "#fff" : "#d8c9b6" }}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div style={{ background: "var(--surface-3)", border: "1px solid rgba(255,255,255,.09)", borderRadius: 14, padding: "16px 15px", marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
          <span style={{ fontSize: 13, color: "var(--muted)" }}>Fine-tune</span>
          <span style={{ fontSize: 22, fontWeight: 800, color: "#e08a5a" }}>{fmt(ui.timeMin)}</span>
        </div>
        <input
          type="range" min={5} max={240} step={5} value={ui.timeMin}
          onChange={(e) => dispatch({ type: "setTime", m: +e.target.value })}
          style={{ width: "100%", accentColor: "#c67139" }}
        />
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--faint)", marginTop: 2 }}>
          <span>5m</span><span>4h</span>
        </div>
      </div>

      <button
        onClick={() => dispatch({ type: "confirmComplete" })}
        style={{ width: "100%", padding: 15, background: "var(--accent)", border: "none", borderRadius: 999, fontSize: 16, fontWeight: 700, color: "#fff", boxShadow: "0 8px 22px rgba(198,113,57,.35)" }}
      >
        Log {fmt(ui.timeMin)} &amp; complete
      </button>
    </Sheet>
  );
}
