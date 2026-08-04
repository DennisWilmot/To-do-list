"use client";

import React, { createContext, useContext, useEffect, useReducer, useState } from "react";
import type { AppData, DuelState, Goal, GoalAnalysis, GoalMetricCandidate, GrillState, MilestoneDraft, MilestoneProbe, Tab } from "./types";
import { seed } from "./seed";

// v2 starts clean: v1 shipped with demo personal data and should not hydrate into a real workspace.
const STORAGE_KEY = "anchor-todo-v4";
const GOAL_DRAFT_KEY = "anchor-goal-draft-v1";
const GOAL_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface UIState {
  tab: Tab;
  draft: string;
  mapFor: number | null;
  completeFor: number | null;
  timeMin: number;
  closeFor: number | null;
  closeReason: string;
  checkinFor: string | null;
  checkinVal: string;
  duel: DuelState | null;
  grill: GrillState | null;
  grillDraft: GrillState | null;
  noteFor: string | null;
}

const initialUI: UIState = {
  tab: "today",
  draft: "",
  mapFor: null,
  completeFor: null,
  timeMin: 15,
  closeFor: null,
  closeReason: "",
  checkinFor: null,
  checkinVal: "",
  duel: null,
  grill: null,
  grillDraft: null,
  noteFor: null,
};

export interface State {
  data: AppData;
  ui: UIState;
}

type Action =
  | { type: "hydrate"; data: AppData }
  | { type: "hydrateGoalDraft"; grill: GrillState | null }
  | { type: "setTab"; tab: Tab }
  | { type: "openNotes" }
  | { type: "newNote" }
  | { type: "openNote"; id: string }
  | { type: "closeNote" }
  | { type: "updateNote"; id: string; body: string }
  | { type: "deleteNote"; id: string }
  | { type: "setDraft"; v: string }
  | { type: "submitDraft" }
  | { type: "pickGoal"; goalId: string | null }
  | { type: "cancelMap" }
  | { type: "openComplete"; id: number }
  | { type: "setTime"; m: number }
  | { type: "confirmComplete" }
  | { type: "cancelComplete" }
  | { type: "openClose"; id: number }
  | { type: "setCloseReason"; v: string }
  | { type: "confirmClose" }
  | { type: "cancelClose" }
  | { type: "openCheckin"; id: string }
  | { type: "setCheckinVal"; v: string }
  | { type: "confirmCheckin" }
  | { type: "cancelCheckin" }
  | { type: "startDuel"; pending: Goal | null }
  | { type: "pickDuel"; side: "a" | "b" }
  | { type: "applyDuel" }
  | { type: "cancelDuel" }
  | { type: "openGrill" }
  | { type: "resumeGrillDraft" }
  | { type: "setGrill"; key: keyof GrillState; v: string | number }
  | { type: "applyGoalAnalysis"; analysis: GoalAnalysis }
  | { type: "pickGoalMetric"; metric: GoalMetricCandidate }
  | { type: "applyMilestones"; milestones: MilestoneDraft[] }
  | { type: "setGrillProbeState"; probes: MilestoneProbe[]; answers: string[] }
  | { type: "toggleMilestone"; goalId: string; milestoneId: string }
  | { type: "rollDay"; today: string; week: string }
  | { type: "grillNext" }
  | { type: "acceptGoal" }
  | { type: "saveGrillDraft" }
  | { type: "rethinkGrill" }
  | { type: "discardGrillDraft" }
  | { type: "reset" };

function grillCanNext(g: GrillState | null): boolean {
  if (!g) return false;
  if (g.step === 0) return g.name.trim().length > 1;
  if (g.step === 1) return g.tradeoff.trim().length > 3;
  if (g.step === 2)
    return !!(g.metric.trim() && g.current !== "" && g.target !== "" && g.unit.trim() && (g.deadline || g.weeks));
  if (g.step === 4) return Boolean(g.milestones?.length);
  return true;
}

/** Build every unordered pair from the pool and shuffle. */
function buildPairs(pool: Goal[]): [string, string][] {
  const pairs: [string, string][] = [];
  for (let i = 0; i < pool.length; i++)
    for (let j = i + 1; j < pool.length; j++) pairs.push([pool[i].id, pool[j].id]);
  for (let i = pairs.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [pairs[i], pairs[k]] = [pairs[k], pairs[i]];
  }
  return pairs;
}

function localDate(date = new Date()): string {
  return date.toLocaleDateString("en-CA");
}

function addWeeks(date: string, weeks: number): string {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + weeks * 7);
  return localDate(d);
}

function weeksBetween(start: string, end: string): number {
  const from = new Date(`${start}T12:00:00`).getTime();
  const to = new Date(`${end}T12:00:00`).getTime();
  return Math.max(1, Math.ceil((to - from) / 604800000));
}

function emptyGrill(): GrillState {
  return {
    step: 0,
    name: "",
    tradeoff: "",
    metric: "",
    unit: "",
    current: "",
    target: "",
    deadline: "",
    weeks: "",
    color: "#d99a3f",
    question: "",
    readback: "",
    milestones: [],
    probes: [],
    probeAnswers: [],
    updatedAt: new Date().toISOString(),
  };
}

function touchGrill(grill: GrillState): GrillState {
  return { ...grill, updatedAt: new Date().toISOString() };
}

function compactGoalTitle(grill: GrillState): string {
  const generated = grill.title?.trim() || grill.analysis?.title?.trim();
  if (generated) return generated.slice(0, 90);
  const firstThought = grill.name.trim().split(/[.!?\n]/)[0]?.trim() || "Untitled goal";
  return firstThought.length > 90 ? `${firstThought.slice(0, 87)}…` : firstThought;
}

/** Tolerant migration for older JSON backups and localStorage snapshots. */
function normalizeData(raw: Partial<AppData>): AppData {
  const goals = Array.isArray(raw.goals) ? raw.goals : [];
  const todos = Array.isArray(raw.todos) ? raw.todos : [];
  return {
    nextId: Number.isFinite(raw.nextId) ? raw.nextId! : 1,
    checkinDue: goals.length > 0 && Boolean(raw.checkinDue),
    checkedGoalIds: Array.isArray(raw.checkedGoalIds) ? raw.checkedGoalIds : [],
    lastCheckinWeek: raw.lastCheckinWeek,
    lastOpenedDate: raw.lastOpenedDate,
    activeTimeWeek: raw.activeTimeWeek,
    goals,
    regret: raw.regret && typeof raw.regret === "object" ? raw.regret : {},
    todos,
    notes: Array.isArray(raw.notes) ? raw.notes : [],
    week: raw.week && typeof raw.week === "object" ? raw.week : {},
    trend: Array.isArray(raw.trend) ? raw.trend.slice(-8) : [],
  };
}

/** Turn duel wins into normalized weights summing to 100 (Laplace-smoothed). */
export function duelWeights(d: DuelState): Record<string, number> {
  const ids = d.pool.map((g) => g.id);
  const smoothed: Record<string, number> = {};
  let tot = 0;
  ids.forEach((id) => {
    smoothed[id] = d.wins[id] + 1;
    tot += smoothed[id];
  });
  const w: Record<string, number> = {};
  let acc = 0;
  ids.forEach((id, i) => {
    if (i < ids.length - 1) {
      w[id] = Math.round((smoothed[id] / tot) * 100);
      acc += w[id];
    } else {
      w[id] = 100 - acc;
    }
  });
  return w;
}

function reducer(state: State, action: Action): State {
  const { data, ui } = state;
  switch (action.type) {
    case "hydrate":
      return { ...state, data: normalizeData(action.data) };
    case "hydrateGoalDraft":
      return { ...state, ui: { ...ui, grillDraft: action.grill } };
    case "setTab":
      return { ...state, ui: { ...ui, tab: action.tab } };
    case "openNotes": {
      const now = new Date().toISOString();
      const id = `n-${Date.now()}`;
      return {
        data: { ...data, notes: [{ id, body: "", createdAt: now, updatedAt: now }, ...data.notes] },
        ui: { ...ui, tab: "notes", noteFor: id },
      };
    }
    case "newNote": {
      const now = new Date().toISOString();
      const id = `n-${Date.now()}`;
      return {
        data: { ...data, notes: [{ id, body: "", createdAt: now, updatedAt: now }, ...data.notes] },
        ui: { ...ui, noteFor: id },
      };
    }
    case "openNote":
      return { ...state, ui: { ...ui, noteFor: action.id } };
    case "closeNote":
      return { ...state, ui: { ...ui, noteFor: null } };
    case "updateNote":
      return {
        ...state,
        data: { ...data, notes: data.notes.map((note) => note.id === action.id ? { ...note, body: action.body, updatedAt: new Date().toISOString() } : note) },
      };
    case "deleteNote":
      return {
        data: { ...data, notes: data.notes.filter((note) => note.id !== action.id) },
        ui: { ...ui, noteFor: null },
      };
    case "setDraft":
      return { ...state, ui: { ...ui, draft: action.v } };
    case "submitDraft": {
      if (data.checkinDue) return state;
      const text = ui.draft.trim();
      if (!text) return state;
      const id = data.nextId;
      return {
        data: { ...data, todos: [...data.todos, { id, text, createdAt: localDate() }], nextId: id + 1 },
        ui: { ...ui, draft: "", mapFor: id },
      };
    }
    case "pickGoal":
      return {
        data: {
          ...data,
          todos: data.todos.map((t) => (t.id === ui.mapFor ? { ...t, goalId: action.goalId } : t)),
        },
        ui: { ...ui, mapFor: null },
      };
    case "cancelMap":
      return {
        data: { ...data, todos: data.todos.filter((todo) => todo.id !== ui.mapFor) },
        ui: { ...ui, mapFor: null },
      };
    case "openComplete":
      return { ...state, ui: { ...ui, completeFor: action.id, timeMin: 15 } };
    case "setTime":
      return { ...state, ui: { ...ui, timeMin: action.m } };
    case "confirmComplete": {
      const id = ui.completeFor;
      const t = data.todos.find((x) => x.id === id);
      if (!t) return { ...state, ui: { ...ui, completeFor: null } };
      const k = t.goalId || "_un";
      return {
        data: {
          ...data,
          todos: data.todos.map((x) =>
            x.id === id ? { ...x, done: true, timeSpent: ui.timeMin, carriedDays: 0, closedAt: localDate() } : x
          ),
          week: { ...data.week, [k]: (data.week[k] || 0) + ui.timeMin },
        },
        ui: { ...ui, completeFor: null },
      };
    }
    case "cancelComplete":
      return { ...state, ui: { ...ui, completeFor: null } };
    case "openClose":
      return { ...state, ui: { ...ui, closeFor: action.id, closeReason: "" } };
    case "setCloseReason":
      return { ...state, ui: { ...ui, closeReason: action.v } };
    case "confirmClose": {
      const r = ui.closeReason.trim();
      if (!r) return state;
      return {
        data: {
          ...data,
          todos: data.todos.map((t) =>
            t.id === ui.closeFor ? { ...t, done: true, dropped: true, reason: r, carriedDays: 0, closedAt: localDate() } : t
          ),
        },
        ui: { ...ui, closeFor: null },
      };
    }
    case "cancelClose":
      return { ...state, ui: { ...ui, closeFor: null } };
    case "openCheckin":
      return { ...state, ui: { ...ui, checkinFor: action.id, checkinVal: "" } };
    case "setCheckinVal":
      return { ...state, ui: { ...ui, checkinVal: action.v } };
    case "confirmCheckin": {
      const v = parseFloat(ui.checkinVal);
      if (isNaN(v)) return state;
      const checkedGoalIds = Array.from(new Set([...(data.checkedGoalIds || []), ui.checkinFor!]));
      const gateComplete = checkedGoalIds.length >= data.goals.length;
      return {
        data: {
          ...data,
          checkinDue: !gateComplete,
          checkedGoalIds: gateComplete ? [] : checkedGoalIds,
          lastCheckinWeek: gateComplete ? currentWeekKey() : data.lastCheckinWeek,
          goals: data.goals.map((g) =>
            g.id === ui.checkinFor ? { ...g, series: [...g.series, v] } : g
          ),
        },
        ui: { ...ui, checkinFor: null },
      };
    }
    case "cancelCheckin":
      return { ...state, ui: { ...ui, checkinFor: null } };
    case "startDuel": {
      const pool = action.pending ? [...data.goals, action.pending] : [...data.goals];
      const wins: Record<string, number> = {};
      pool.forEach((g) => (wins[g.id] = 0));
      return {
        ...state,
        ui: { ...ui, duel: { pool, pairs: buildPairs(pool), idx: 0, wins, pending: action.pending } },
      };
    }
    case "pickDuel": {
      const d = ui.duel;
      if (!d) return state;
      const [a, b] = d.pairs[d.idx];
      const w = action.side === "a" ? a : b;
      return {
        ...state,
        ui: { ...ui, duel: { ...d, wins: { ...d.wins, [w]: d.wins[w] + 1 }, idx: d.idx + 1 } },
      };
    }
    case "applyDuel": {
      const d = ui.duel;
      if (!d) return state;
      const w = duelWeights(d);
      let goals = data.goals.map((g) => ({ ...g, weight: w[g.id] ?? g.weight }));
      if (d.pending) goals = [...goals, { ...d.pending, weight: w[d.pending.id] }];
      return {
        data: {
          ...data,
          goals,
          checkinDue: false,
          lastCheckinWeek: data.lastCheckinWeek || currentWeekKey(),
        },
        ui: { ...ui, duel: null, grill: null, grillDraft: null, tab: "goals" },
      };
    }
    case "cancelDuel":
      return { ...state, ui: { ...ui, duel: null } };
    case "openGrill":
      if (data.goals.length >= 5) return state;
      return {
        ...state,
        ui: {
          ...ui,
          grill: touchGrill(emptyGrill()),
        },
      };
    case "resumeGrillDraft":
      return ui.grillDraft
        ? { ...state, ui: { ...ui, grill: touchGrill(ui.grillDraft), grillDraft: null } }
        : state;
    case "setGrill":
      return ui.grill
        ? { ...state, ui: { ...ui, grill: touchGrill({ ...ui.grill, [action.key]: action.v }) } }
        : state;
    case "applyGoalAnalysis": {
      if (!ui.grill) return state;
      const first = action.analysis.outcomes[0];
      return {
        ...state,
        ui: {
          ...ui,
          grill: {
            ...ui.grill,
            analysis: action.analysis,
            title: action.analysis.title,
            question: action.analysis.question,
            metric: first?.metric || "",
            current: first?.current || "",
            target: first?.target || "",
            unit: first?.unit || "",
            deadline: action.analysis.deadlineDate || "",
            weeks: action.analysis.deadlineWeeks || "",
          },
        },
      };
    }
    case "pickGoalMetric":
      return ui.grill
        ? {
            ...state,
            ui: {
              ...ui,
              grill: {
                ...ui.grill,
                metric: action.metric.metric,
                current: action.metric.current,
                target: action.metric.target,
                unit: action.metric.unit,
              },
            },
          }
        : state;
    case "applyMilestones":
      return ui.grill
        ? { ...state, ui: { ...ui, grill: touchGrill({ ...ui.grill, milestones: action.milestones }) } }
        : state;
    case "setGrillProbeState":
      return ui.grill
        ? { ...state, ui: { ...ui, grill: touchGrill({ ...ui.grill, probes: action.probes, probeAnswers: action.answers }) } }
        : state;
    case "toggleMilestone":
      return {
        ...state,
        data: {
          ...data,
          goals: data.goals.map((goal) => goal.id === action.goalId
            ? {
                ...goal,
                milestones: (goal.milestones || []).map((milestone) => milestone.id === action.milestoneId
                  ? { ...milestone, done: !milestone.done }
                  : milestone),
              }
            : goal),
        },
      };
    case "grillNext":
      return grillCanNext(ui.grill)
        ? { ...state, ui: { ...ui, grill: touchGrill({ ...ui.grill!, step: ui.grill!.step + 1 }) } }
        : state;
    case "acceptGoal": {
      const g = ui.grill;
      if (!g || data.goals.length >= 5) return state;
      const id = "g" + data.nextId;
      const cur = parseFloat(g.current);
      const tgt = parseFloat(g.target);
      const createdAt = localDate();
      const deadline = g.deadline || addWeeks(createdAt, parseInt(g.weeks) || 8);
      const weeks = weeksBetween(createdAt, deadline);
      const pending: Goal = {
        id, kind: "New", name: compactGoalTitle(g), brief: g.name, context: g.analysis?.context || [], color: g.color, metric: g.metric, unit: g.unit,
        baseline: cur, target: tgt, weeks, series: [cur], weight: 0,
        createdAt, deadline,
        milestones: (g.milestones || []).map((milestone, index) => ({ ...milestone, id: `${id}-m${index + 1}` })),
      };
      const pool = [...data.goals, pending];
      const wins: Record<string, number> = {};
      pool.forEach((x) => (wins[x.id] = 0));
      return {
        data: {
          ...data,
          nextId: data.nextId + 1,
          regret: { ...data.regret, [id]: `You never reached ${g.target} ${g.unit} on "${g.name}".` },
        },
        ui: { ...ui, grillDraft: null, duel: { pool, pairs: buildPairs(pool), idx: 0, wins, pending } },
      };
    }
    case "saveGrillDraft":
      return ui.grill
        ? { ...state, ui: { ...ui, grillDraft: touchGrill(ui.grill), grill: null } }
        : state;
    case "rethinkGrill":
      return ui.grill
        ? { ...state, ui: { ...ui, grill: touchGrill({ ...ui.grill, step: 0 }) } }
        : state;
    case "discardGrillDraft":
      return { ...state, ui: { ...ui, grill: null, grillDraft: null } };
    case "rollDay":
      if (data.lastOpenedDate === action.today && data.activeTimeWeek === action.week) return state;
      const weekChanged = Boolean(data.activeTimeWeek && data.activeTimeWeek !== action.week);
      const alignedMinutes = data.goals.reduce((sum, goal) => sum + (data.week[goal.id] || 0), 0);
      const rolledTrend = weekChanged && Object.values(data.week).some((minutes) => minutes > 0)
        ? [...data.trend, { a: alignedMinutes, u: data.week._un || 0 }].slice(-8)
        : data.trend;
      const gateDue = data.goals.length > 0 && data.lastCheckinWeek !== action.week;
      return {
        ...state,
        data: {
          ...data,
          checkinDue: gateDue,
          checkedGoalIds: gateDue ? [] : data.checkedGoalIds,
          lastOpenedDate: action.today,
          activeTimeWeek: action.week,
          week: weekChanged ? {} : data.week,
          trend: rolledTrend,
          todos: data.lastOpenedDate === action.today
            ? data.todos
            : data.todos.map((todo) =>
                todo.done ? todo : { ...todo, carriedDays: (todo.carriedDays || 0) + 1 }
              )
        }
      };
    case "reset":
      return { data: structuredClone(seed), ui: initialUI };
    default:
      return state;
  }
}

const StoreContext = createContext<{ state: State; dispatch: React.Dispatch<Action> } | null>(null);

function currentWeekKey(date = new Date()): string {
  const monday = new Date(date);
  const day = monday.getDay();
  monday.setDate(monday.getDate() - (day === 0 ? 6 : day - 1));
  return monday.toLocaleDateString("en-CA");
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, { data: seed, ui: initialUI });
  const [hydrated, setHydrated] = useState(false);

  // hydrate from localStorage after mount (avoids SSR mismatch)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) dispatch({ type: "hydrate", data: JSON.parse(raw) });
      const rawDraft = localStorage.getItem(GOAL_DRAFT_KEY);
      if (rawDraft) {
        const saved = JSON.parse(rawDraft) as { savedAt?: string; grill?: GrillState };
        const savedAt = new Date(saved.savedAt || saved.grill?.updatedAt || 0).getTime();
        if (saved.grill && Number.isFinite(savedAt) && Date.now() - savedAt < GOAL_DRAFT_TTL_MS) {
          dispatch({ type: "hydrateGoalDraft", grill: { ...saved.grill, updatedAt: new Date(savedAt).toISOString() } });
        } else {
          localStorage.removeItem(GOAL_DRAFT_KEY);
        }
      }
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    const today = new Date().toLocaleDateString("en-CA");
    dispatch({ type: "rollDay", today, week: currentWeekKey() });
  }, []);

  // persist data slice
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
    } catch {}
  }, [hydrated, state.data]);

  // A goal-in-progress is kept outside the active goal list for seven days.
  useEffect(() => {
    if (!hydrated) return;
    // Starting a fresh goal must not erase an older saved draft before the new
    // brief has any content of its own.
    const grill = state.ui.grill?.name.trim() ? state.ui.grill : state.ui.grillDraft;
    try {
      if (grill && grill.name.trim()) {
        const savedAt = new Date().toISOString();
        localStorage.setItem(GOAL_DRAFT_KEY, JSON.stringify({ savedAt, grill: { ...grill, updatedAt: savedAt } }));
      } else {
        localStorage.removeItem(GOAL_DRAFT_KEY);
      }
    } catch {}
  }, [hydrated, state.ui.grill, state.ui.grillDraft]);

  return <StoreContext.Provider value={{ state, dispatch }}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}
