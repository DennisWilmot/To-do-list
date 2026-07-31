import type { Goal, Milestone } from "./types";

export function milestoneReached(goal: Goal, milestone: Milestone): boolean {
  if (milestone.completion === "manual" || milestone.target == null) return Boolean(milestone.done);
  const current = goal.series[goal.series.length - 1] ?? goal.baseline;
  return goal.target >= goal.baseline ? current >= milestone.target : current <= milestone.target;
}

export function milestoneDueDate(goal: Goal, milestone: Milestone): Date {
  const start = new Date(`${goal.createdAt || new Date().toLocaleDateString("en-CA")}T12:00:00`);
  start.setDate(start.getDate() + milestone.week * 7);
  return start;
}

export function milestoneSummary(goal: Goal) {
  const milestones = goal.milestones || [];
  const completed = milestones.filter((milestone) => milestoneReached(goal, milestone));
  const next = milestones.find((milestone) => !milestoneReached(goal, milestone));
  return { total: milestones.length, completed: completed.length, next };
}
