"use client";

import { useStore } from "@/lib/store";
import Sheet, { sheetKicker, sheetTitle } from "./Sheet";

export default function CloseSheet() {
  const { state, dispatch } = useStore();
  const { data, ui } = state;
  if (ui.closeFor == null) return null;
  const text = data.todos.find((t) => t.id === ui.closeFor)?.text || "";
  const canDrop = ui.closeReason.trim().length > 0;

  return (
    <Sheet onClose={() => dispatch({ type: "cancelClose" })} accent="rgba(224,138,90,.28)">
      <div style={sheetKicker("#e08a5a")}>No longer doing?</div>
      <div style={{ ...sheetTitle, marginBottom: 6 }}>&quot;{text}&quot;</div>
      <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 14 }}>You can drop it — but say why. This gets remembered.</div>
      <textarea
        value={ui.closeReason}
        onChange={(e) => dispatch({ type: "setCloseReason", v: e.target.value })}
        placeholder="e.g. Overtaken by the client escalation; not worth it this week."
        style={{ width: "100%", height: 86, resize: "none", border: "1px solid rgba(224,138,90,.3)", background: "var(--surface-3)", borderRadius: 14, padding: "13px 14px", fontSize: 15, lineHeight: 1.4, outline: "none", color: "var(--text)" }}
      />
      <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
        <button onClick={() => dispatch({ type: "cancelClose" })} style={{ flex: 1, padding: 15, background: "#33281f", border: "none", borderRadius: 999, fontSize: 15, fontWeight: 600, color: "#d8c9b6" }}>Keep it</button>
        <button
          onClick={() => dispatch({ type: "confirmClose" })}
          disabled={!canDrop}
          style={{ flex: 1, padding: 15, background: "#b0492f", border: "none", borderRadius: 999, fontSize: 15, fontWeight: 700, color: "#fff", opacity: canDrop ? 1 : 0.45 }}
        >
          Drop it
        </button>
      </div>
    </Sheet>
  );
}
