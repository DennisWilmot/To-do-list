export type GoalKind = "Business" | "Fitness" | "Health" | "New" | string;
export const CARE_BUCKET_ID = "_care";

export interface Goal {
  id: string;
  kind: GoalKind;
  name: string;
  /** The full goal brief supplied during the grill; name remains the compact label. */
  brief?: string;
  /** Durable non-metric context retained from the original brief. */
  context?: string[];
  color: string;
  metric: string;
  unit: string;
  baseline: number;
  target: number;
  weeks: number;
  /** Local YYYY-MM-DD dates keep deadline math stable offline. */
  createdAt?: string;
  deadline?: string;
  /** weekly check-in values, oldest first; last entry is "current" */
  series: number[];
  /** declared weight (0-100), derived from the pairwise duel */
  weight: number;
  milestones?: Milestone[];
}

export interface Milestone {
  id: string;
  title: string;
  target?: number;
  week: number;
  kind?: string;
  evidence?: string;
  completion?: "goal_metric" | "manual";
  done?: boolean;
}

export type MilestoneDraft = Omit<Milestone, "id">;

export interface MilestoneProbe {
  topic: string;
  question: string;
}

export interface MilestoneInsight extends MilestoneProbe {
  answer: string;
}

export interface Todo {
  id: number;
  text: string;
  goalId?: string | null;
  carriedDays?: number;
  done?: boolean;
  dropped?: boolean;
  reason?: string;
  timeSpent?: number;
  createdAt?: string;
  closedAt?: string;
}

export interface Note {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppData {
  nextId: number;
  checkinDue: boolean;
  /** Goal ids checked in during the current weekly gate. */
  checkedGoalIds?: string[];
  /** ISO-like Monday date for the most recently completed weekly gate. */
  lastCheckinWeek?: string;
  /** Local YYYY-MM-DD used to carry unfinished work forward once per day. */
  lastOpenedDate?: string;
  /** Week key associated with the current `week` time bucket. */
  activeTimeWeek?: string;
  goals: Goal[];
  regret: Record<string, string>;
  todos: Todo[];
  notes: Note[];
  /** minutes logged this week, keyed by goalId or "_un" */
  week: Record<string, number>;
  /** 8-week aligned/unaligned minute totals */
  trend: { a: number; u: number }[];
}

export type Tab = "today" | "goals" | "notes" | "insights";

export interface GrillState {
  step: number;
  name: string;
  tradeoff: string;
  metric: string;
  unit: string;
  current: string;
  target: string;
  /** Local YYYY-MM-DD deadline; weeks is retained for older saved drafts. */
  deadline: string;
  weeks: string;
  color: string;
  /** Compact label generated from the full goal brief. */
  title?: string;
  /** Adaptive path-grill state, persisted with the goal draft. */
  probes?: MilestoneProbe[];
  probeAnswers?: string[];
  updatedAt?: string;
  question?: string;
  readback?: string;
  analysis?: GoalAnalysis;
  milestones?: MilestoneDraft[];
}

export interface GoalMetricCandidate {
  metric: string;
  current: string;
  target: string;
  unit: string;
}

export interface GoalAnalysis {
  title: string;
  summary: string;
  context: string[];
  outcomes: GoalMetricCandidate[];
  missing: string[];
  compound: boolean;
  question: string;
  deadlineDate?: string;
  /** Backward compatibility for analysis responses saved before date deadlines. */
  deadlineWeeks: string;
}

export interface DuelState {
  pool: Goal[];
  pairs: [string, string][];
  idx: number;
  wins: Record<string, number>;
  pending: Goal | null;
}
