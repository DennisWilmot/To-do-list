"use client";

import { useStore } from "@/lib/store";
import { chartGeometry, round } from "@/lib/projection";
import { glow, statusOf } from "@/lib/theme";
import MilestoneTrack from "@/components/MilestoneTrack";

export default function GoalsScreen() {
  const { state, dispatch } = useStore();
  const { data, ui } = state;
  const open = data.todos.filter((t) => !t.done);
  const atGoalLimit = data.goals.length >= 5;

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "6px 22px 110px" }}>
      <h1 style={{ margin: "6px 0 4px", fontSize: 33, letterSpacing: "-.5px" }}>Goals</h1>
      <p style={{ margin: "0 0 16px", fontSize: 13.5, lineHeight: 1.45, color: "var(--muted)" }}>
        Each goal is measurable, has a deadline, and carries a weight set by your duel.
      </p>

      <button
        onClick={() => dispatch({ type: "startDuel", pending: null })}
        disabled={data.goals.length < 2}
        style={{ width: "100%", textAlign: "left", marginBottom: 16, padding: "15px 17px", background: "var(--surface-2)", border: "1px solid rgba(122,138,94,.4)", borderRadius: 16, display: "flex", alignItems: "center", gap: 13, opacity: data.goals.length < 2 ? 0.45 : 1 }}
      >
        <span style={{ fontSize: 22 }}>⚖</span>
        <span style={{ flex: 1 }}>
          <span style={{ display: "block", fontSize: 15, fontWeight: 700, color: "var(--text)" }}>Re-weigh with a duel</span>
          <span style={{ fontSize: 12.5, color: "var(--muted)" }}>Future-regret face-offs decide the split</span>
        </span>
        <span style={{ fontSize: 19, color: "var(--accent-2)" }}>›</span>
      </button>

      {data.goals.map((g) => {
        const geo = chartGeometry(g);
        const st = statusOf(geo.proj.onTrack, geo.proj.behind);
        const progPct = Math.max(0, Math.min(100, Math.round(geo.proj.pLast * 100)));
        return (
          <div key={g.id} style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 18, padding: "17px 17px 15px", marginBottom: 13, boxShadow: "0 4px 20px rgba(0,0,0,.35)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                <span style={{ width: 11, height: 11, borderRadius: "50%", background: g.color, boxShadow: `0 0 10px ${glow(g.color)}` }} />
                <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".5px", textTransform: "uppercase", color: g.color }}>{g.kind}</span>
              </div>
              <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text)", background: "rgba(255,255,255,.06)", padding: "3px 10px", borderRadius: 999 }}>{g.weight}% weight</span>
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, margin: "9px 0 12px", lineHeight: 1.25, color: "var(--text)" }}>{g.name}</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 8 }}>
              <span style={{ fontSize: 24, fontWeight: 800, color: g.color }}>{round(geo.cur)} {g.unit}</span>
              <span style={{ fontSize: 13, color: "var(--muted)" }}>/ {round(g.target)} {g.unit} target</span>
              <span style={{ marginLeft: "auto", fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 999, color: st.fg, background: st.bg }}>{st.label}</span>
            </div>
            <div style={{ height: 7, borderRadius: 7, background: "rgba(255,255,255,.08)", overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${progPct}%`, background: g.color, boxShadow: `0 0 8px ${glow(g.color)}` }} />
            </div>
            <MilestoneTrack goal={g} />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 11 }}>
              <span style={{ fontSize: 12, color: "var(--muted)" }}>{geo.proj.remainingWeeks} week{geo.proj.remainingWeeks === 1 ? "" : "s"} left</span>
              <button onClick={() => dispatch({ type: "openCheckin", id: g.id })} style={{ fontSize: 13, fontWeight: 700, color: "var(--accent-2)", background: "rgba(122,138,94,.14)", border: "none", padding: "7px 14px", borderRadius: 999 }}>Check in</button>
            </div>
          </div>
        );
      })}

      {data.goals.length === 0 && (
        <div style={{ padding: "26px 12px 22px", textAlign: "center" }}>
          <div style={{ fontFamily: "Caprasimo, serif", fontSize: 23, marginBottom: 8 }}>Name an outcome first.</div>
          <div style={{ fontSize: 13.5, lineHeight: 1.5, color: "var(--muted)" }}>A goal needs a number, a target, and a deadline. The grill makes the cost explicit.</div>
        </div>
      )}

      <button
        onClick={() => dispatch({ type: "openGrill" })}
        disabled={atGoalLimit}
        style={{ width: "100%", marginTop: 4, padding: 15, border: "1.5px dashed rgba(198,113,57,.45)", background: "rgba(198,113,57,.07)", borderRadius: 16, color: "#e08a5a", opacity: atGoalLimit ? 0.55 : 1 }}
      >
        <span style={{ display: "block", fontSize: 15, fontWeight: 700 }}>
          {atGoalLimit ? "5-goal limit reached" : "+ Propose a new goal"}
        </span>
        {atGoalLimit && <span style={{ display: "block", marginTop: 3, fontSize: 11.5, color: "var(--muted)" }}>Care tasks don&apos;t count toward this limit</span>}
      </button>
      {ui.grillDraft && !atGoalLimit && (
        <button
          onClick={() => dispatch({ type: "resumeGrillDraft" })}
          style={{ width: "100%", marginTop: 10, padding: 14, border: "1px solid rgba(122,138,94,.4)", background: "rgba(122,138,94,.09)", borderRadius: 16, color: "var(--accent-2-bright)" }}
        >
          <span style={{ display: "block", fontSize: 14.5, fontWeight: 700 }}>Resume saved goal</span>
          <span style={{ display: "block", marginTop: 3, fontSize: 11.5, color: "var(--muted)" }}>Private draft · kept for 7 days</span>
        </button>
      )}
    </div>
  );
}
