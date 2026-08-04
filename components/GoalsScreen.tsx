"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import { chartGeometry, round } from "@/lib/projection";
import { glow, statusOf } from "@/lib/theme";
import MilestoneTrack from "@/components/MilestoneTrack";

function deadlineLabel(value?: string): string {
  if (!value) return "No deadline date";
  return `Due ${new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(`${value}T12:00:00`))}`;
}

export default function GoalsScreen() {
  const { state, dispatch } = useStore();
  const { data, ui } = state;
  const [expandedGoalIds, setExpandedGoalIds] = useState<Set<string>>(() => new Set());
  const atGoalLimit = data.goals.length >= 5;
  const rankedGoals = [...data.goals].sort((a, b) => b.weight - a.weight);
  const toggleGoal = (id: string) => setExpandedGoalIds((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "6px 22px 110px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "6px 0 4px" }}>
        <h1 style={{ margin: 0, fontSize: 33, letterSpacing: "-.5px" }}>Goals</h1>
        <button
          aria-label="Re-weigh goals"
          title="Re-weigh goals"
          onClick={() => dispatch({ type: "startDuel", pending: null })}
          disabled={data.goals.length < 2}
          style={{ width: 38, height: 38, display: "grid", placeItems: "center", padding: 0, border: "1px solid rgba(122,138,94,.35)", borderRadius: "50%", background: "rgba(122,138,94,.1)", color: "var(--accent-2-bright)", fontSize: 19, opacity: data.goals.length < 2 ? 0.4 : 1 }}
        >
          ⚖
        </button>
      </div>
      <p style={{ margin: "0 0 16px", fontSize: 13.5, lineHeight: 1.45, color: "var(--muted)" }}>
        Each goal is measurable, has a deadline, and carries a weight set by your duel.
      </p>

      {rankedGoals.map((g) => {
        const geo = chartGeometry(g);
        const st = statusOf(geo.proj.onTrack, geo.proj.behind);
        const progPct = Math.max(0, Math.min(100, Math.round(geo.proj.pLast * 100)));
        const expanded = expandedGoalIds.has(g.id);
        return (
          <div key={g.id} style={{ background: "var(--surface)", border: `1px solid ${expanded ? `${g.color}55` : "var(--line)"}`, borderRadius: 18, marginBottom: 11, boxShadow: "0 4px 20px rgba(0,0,0,.28)", overflow: "hidden" }}>
            <button
              aria-expanded={expanded}
              onClick={() => toggleGoal(g.id)}
              style={{ width: "100%", display: "flex", alignItems: "flex-start", gap: 14, padding: "17px", border: "none", background: "transparent", color: "var(--text)", textAlign: "left" }}
            >
              <span style={{ flex: 1, minWidth: 0, fontSize: 17, fontWeight: 700, lineHeight: 1.3 }}>{g.name}</span>
              <span style={{ flex: "none", fontSize: 12, fontWeight: 700, color: "var(--text)", background: "rgba(255,255,255,.06)", padding: "4px 10px", borderRadius: 999 }}>{g.weight}% weight</span>
            </button>
            {expanded && (
              <div style={{ padding: "0 17px 15px", animation: "fadeIn .16s ease" }}>
                <div style={{ height: 1, background: "var(--line-row)", marginBottom: 14 }} />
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
                  <span style={{ fontSize: 12, color: "var(--muted)" }}>{deadlineLabel(g.deadline)}</span>
                  <button onClick={() => dispatch({ type: "openCheckin", id: g.id })} style={{ fontSize: 13, fontWeight: 700, color: "var(--accent-2)", background: "rgba(122,138,94,.14)", border: "none", padding: "7px 14px", borderRadius: 999 }}>Check in</button>
                </div>
              </div>
            )}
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
