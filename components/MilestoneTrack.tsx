"use client";

import type { Goal } from "@/lib/types";
import { milestoneReached, milestoneSummary } from "@/lib/milestones";
import { round } from "@/lib/projection";
import { useStore } from "@/lib/store";

export default function MilestoneTrack({ goal }: { goal: Goal }) {
  const { dispatch } = useStore();
  const milestones = goal.milestones || [];
  if (!milestones.length) return null;
  const summary = milestoneSummary(goal);

  return (
    <div style={{ marginTop: 14, paddingTop: 13, borderTop: "1px solid var(--line-row)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
        <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: ".35px", textTransform: "uppercase", color: "var(--muted)" }}>Milestones</span>
        <span style={{ fontSize: 11.5, color: "var(--muted)" }}>{summary.completed}/{summary.total} reached</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 10 }}>
        {milestones.map((milestone, index) => {
          const reached = milestoneReached(goal, milestone);
          return (
            <div key={milestone.id} style={{ display: "flex", alignItems: "center", flex: index === milestones.length - 1 ? "none" : 1 }}>
              <span title={milestone.target != null ? `${milestone.title}: ${round(milestone.target)} ${goal.unit}` : `${milestone.title}: ${milestone.evidence || "manual checkpoint"}`} style={{ width: 13, height: 13, flex: "none", borderRadius: "50%", background: reached ? goal.color : "var(--surface-3)", border: `2px solid ${reached ? goal.color : "var(--faint)"}`, boxShadow: reached ? `0 0 7px ${goal.color}66` : "none" }} />
              {index < milestones.length - 1 && <span style={{ height: 1, flex: 1, background: reached ? goal.color : "rgba(255,255,255,.12)" }} />}
            </div>
          );
        })}
      </div>
      {summary.next ? (
        <div>
          <div style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
            <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: "var(--text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Next: {summary.next.title}</span>
            <span style={{ fontSize: 11.5, color: "#e0b46a" }}>week {summary.next.week}</span>
          </div>
          {summary.next.completion === "manual" && (
            <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 7 }}>
              <span style={{ flex: 1, fontSize: 11.5, lineHeight: 1.35, color: "var(--muted)" }}>{summary.next.evidence}</span>
              <button onClick={() => dispatch({ type: "toggleMilestone", goalId: goal.id, milestoneId: summary.next!.id })} style={{ flex: "none", padding: "6px 10px", borderRadius: 999, border: "1px solid rgba(122,138,94,.35)", background: "rgba(122,138,94,.1)", color: "var(--accent-2-bright)", fontSize: 11.5, fontWeight: 700 }}>Mark reached</button>
            </div>
          )}
        </div>
      ) : (
        <div style={{ fontSize: 12.5, color: "var(--accent-2-bright)" }}>All checkpoints reached.</div>
      )}
    </div>
  );
}
