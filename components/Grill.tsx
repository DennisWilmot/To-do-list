"use client";

import { useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { round } from "@/lib/projection";
import type { GrillState, MilestoneDraft, MilestoneInsight, MilestoneProbe } from "@/lib/types";

const SWATCHES = ["#d99a3f", "#c67139", "#7a8a5e", "#b0553a", "#9caf7a"];

function canNext(g: GrillState): boolean {
  if (g.step === 0) return g.name.trim().length > 1;
  if (g.step === 1) return g.tradeoff.trim().length > 3;
  if (g.step === 2)
    return !!(g.metric.trim() && g.current !== "" && g.target !== "" && g.unit.trim() && (g.deadline || g.weeks));
  return true;
}

function localDate(date = new Date()): string {
  return date.toLocaleDateString("en-CA");
}

function deadlineWeeks(g: GrillState): number {
  if (!g.deadline) return Math.max(1, Number.parseInt(g.weeks) || 1);
  const start = new Date(`${localDate()}T12:00:00`).getTime();
  const end = new Date(`${g.deadline}T12:00:00`).getTime();
  return Math.max(1, Math.ceil((end - start) / 604800000));
}

function displayDate(value: string): string {
  if (!value) return "the selected deadline";
  return new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" }).format(new Date(`${value}T12:00:00`));
}

const LOCAL_PROBES: MilestoneProbe[] = [
  { topic: "starting point", question: "What is already working or already built that this plan should start from?" },
  { topic: "path", question: "What do you currently believe will create meaningful progress toward this goal?" },
  { topic: "definition of progress", question: "Besides the final number, what would make an intermediate stage meaningfully complete?" },
];

function localMilestones(g: GrillState, insights: MilestoneInsight[]): MilestoneDraft[] {
  const target = Number(g.target);
  const weeks = deadlineWeeks(g);
  const contextual = insights.filter((item) => item.answer.trim()).slice(0, 3).map((item, index) => ({
    title: `Establish ${item.topic}`,
    week: Math.max(1, Math.round(weeks * ((index + 1) / 5))),
    kind: item.topic,
    evidence: `Observable confirmation of: ${item.answer}`,
    completion: "manual" as const,
  }));
  return [...contextual, { title: `Reach ${target} ${g.unit}`, target, week: weeks, kind: "target", completion: "goal_metric" }];
}

export default function Grill() {
  const { state, dispatch } = useStore();
  const [asking, setAsking] = useState(false);
  const requestLock = useRef(false);
  const g = state.ui.grill;
  if (!g) return null;
  const activeGrill = g;
  const probes = g.probes || [];
  const probeAnswers = g.probeAnswers || [];
  const set = (key: keyof GrillState, v: string) => dispatch({ type: "setGrill", key, v });
  const nextOpacity = canNext(g) ? 1 : 0.4;
  const stepLabel = ["1 of 6", "2 of 6", "3 of 6", "read-back", "path grill", "milestones"][g.step];
  const goals = state.data.goals.map((goal) => goal.name);

  const milestoneInsights: MilestoneInsight[] = probes.map((probe, index) => ({ ...probe, answer: probeAnswers[index] || "" }));

  function updateProbeAnswer(index: number, value: string) {
    const answers = [...probeAnswers];
    answers[index] = value;
    dispatch({ type: "setGrillProbeState", probes, answers });
  }

  async function callAnchor(mode: "analyze_goal" | "read_back" | "probe_milestones" | "plan_milestones", insights = milestoneInsights) {
    const response = await fetch("/api/grill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          name: activeGrill.name,
          tradeoff: activeGrill.tradeoff,
          metric: activeGrill.metric,
          current: activeGrill.current,
          target: activeGrill.target,
          unit: activeGrill.unit,
          weeks: String(deadlineWeeks(activeGrill)),
          deadline: activeGrill.deadline,
          currentDate: localDate(),
          currentTime: new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date()),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          goals,
          insights,
          title: activeGrill.analysis?.title,
          retainedContext: activeGrill.analysis?.context,
        }),
      });
    return response.json();
  }

  async function askAnchor(mode: "analyze_goal" | "read_back") {
    if (asking || requestLock.current) return;
    requestLock.current = true;
    setAsking(true);
    try {
      const result = await callAnchor(mode);
      if (mode === "analyze_goal" && result.analysis) {
        dispatch({ type: "applyGoalAnalysis", analysis: result.analysis });
      } else if (result.text) {
        dispatch({ type: "setGrill", key: "readback", v: result.text });
      }
    } catch {
      // The server supplies a scripted fallback; a full network failure leaves the
      // editable form usable and still advances the fixed goal flow.
    } finally {
      dispatch({ type: "grillNext" });
      requestLock.current = false;
      setAsking(false);
    }
  }

  async function startMilestoneGrill() {
    if (asking || requestLock.current) return;
    requestLock.current = true;
    setAsking(true);
    try {
      const result = await callAnchor("probe_milestones", []);
      if (result.probe?.done) {
        const plan = await callAnchor("plan_milestones", []);
        dispatch({ type: "applyMilestones", milestones: plan.milestones || localMilestones(activeGrill, []) });
        dispatch({ type: "grillNext" });
      } else if (result.probe?.question?.question?.trim()) {
        dispatch({ type: "setGrillProbeState", probes: [result.probe.question], answers: [""] });
      } else {
        throw new Error("Milestone probe returned no usable question.");
      }
    } catch {
      dispatch({ type: "setGrillProbeState", probes: [LOCAL_PROBES[0]], answers: [""] });
    } finally {
      dispatch({ type: "grillNext" });
      requestLock.current = false;
      setAsking(false);
    }
  }

  async function continueMilestoneGrill(generateNow = false) {
    if (asking || requestLock.current) return;
    requestLock.current = true;
    const insights = probes.map((probe, index) => ({ ...probe, answer: probeAnswers[index] || "" }));
    setAsking(true);
    try {
      const probeResult = generateNow ? { probe: { done: true } } : await callAnchor("probe_milestones", insights);
      if (probeResult.probe?.done) {
        const plan = await callAnchor("plan_milestones", insights);
        dispatch({ type: "applyMilestones", milestones: plan.milestones || localMilestones(activeGrill, insights) });
        dispatch({ type: "grillNext" });
      } else if (probeResult.probe?.question?.question?.trim()) {
        dispatch({ type: "setGrillProbeState", probes: [...probes, probeResult.probe.question], answers: [...probeAnswers, ""] });
      } else {
        throw new Error("Milestone probe returned no usable question.");
      }
    } catch {
      const fallback = LOCAL_PROBES[insights.length];
      if (!generateNow && fallback) {
        dispatch({ type: "setGrillProbeState", probes: [...probes, fallback], answers: [...probeAnswers, ""] });
      } else {
        dispatch({ type: "applyMilestones", milestones: localMilestones(activeGrill, insights) });
        dispatch({ type: "grillNext" });
      }
    } finally {
      requestLock.current = false;
      setAsking(false);
    }
  }

  return (
    <div className="viewport-overlay" style={{ zIndex: 30, background: "var(--bg)", display: "flex", flexDirection: "column", animation: "fadeIn .2s ease" }}>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(120% 60% at 50% 0%,#8a3f1e 0%,#3d2318 34%,#1b1512 62%)", pointerEvents: "none" }} />
      <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", height: "100%", maxWidth: 430, width: "100%", margin: "0 auto" }}>
        <div style={{ height: "max(28px, env(safe-area-inset-top))", flex: "none" }} />
        <div style={{ flex: "none", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 20px 12px" }}>
          <button onClick={() => dispatch({ type: "saveGrillDraft" })} style={{ fontSize: 15, color: "var(--muted)", background: "none", border: "none" }}>Save &amp; close</button>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".5px", textTransform: "uppercase", color: "#e08a5a" }}>Grill me — {stepLabel}</span>
          <span style={{ width: 78 }} />
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "8px 22px 30px" }}>
          {g.step === 0 && (
            <>
              <div style={bubble}>Give Anchor the whole brief—not only the target. Include what you want, why this path makes sense, what already exists, constraints, assumptions, and any numbers you know.</div>
              <label style={{ ...lbl, display: "block", marginBottom: 7 }}>GOAL + CONTEXT</label>
              <textarea value={g.name} onChange={(e) => set("name", e.target.value)} placeholder="Describe the outcome and everything that should shape the path…" style={{ ...inp, minHeight: 168, resize: "vertical", fontSize: 16.5, lineHeight: 1.5, marginBottom: 8 }} />
              {g.name.trim() && (
                <div style={{ fontSize: 12.5, lineHeight: 1.45, color: "var(--accent-2-bright)", margin: "3px 2px 13px" }}>Saved locally as you type · kept for 7 days</div>
              )}
              <button disabled={!canNext(g) || asking} onClick={() => askAnchor("analyze_goal")} style={{ ...primary, marginTop: 10, opacity: asking ? 0.6 : nextOpacity }}>
                {asking ? "Reading the whole brief…" : "Understand & continue"}
              </button>
            </>
          )}

          {g.step === 1 && (
            <>
              {g.analysis && (
                <div style={{ marginBottom: 12, padding: "11px 13px", borderRadius: 12, background: "rgba(122,138,94,.1)", border: "1px solid rgba(122,138,94,.22)", fontSize: 12.5, lineHeight: 1.45, color: "var(--accent-2-bright)" }}>
                  Found {g.analysis.outcomes.length || "no complete"} measurable outcome{g.analysis.outcomes.length === 1 ? "" : "s"}. {g.analysis.missing.length ? `Still missing: ${g.analysis.missing.join(" · ")}.` : "No measurement fields are missing."} You&apos;ll confirm the extraction next.
                </div>
              )}
              <div style={bubble}>{g.question || <>You have {state.data.goals.length} active goals already. To make room for <b>{g.name}</b> — what will you deliberately stop or spend less time on?</>}</div>
              <textarea value={g.tradeoff} onChange={(e) => set("tradeoff", e.target.value)} placeholder="Be specific. Vague answers don't count." style={{ ...inp, height: 110, resize: "none", lineHeight: 1.45 }} />
              <button onClick={() => dispatch({ type: "grillNext" })} style={{ ...primary, marginTop: 14, opacity: nextOpacity }}>Continue</button>
            </>
          )}

          {g.step === 2 && (
            <>
              {g.analysis && (
                <div style={{ marginBottom: 20 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".4px", textTransform: "uppercase", color: "var(--accent-2-bright)", marginBottom: 7 }}>Anchor found</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: "var(--text)", lineHeight: 1.35, marginBottom: 7 }}>{g.analysis.title || "Goal brief"}</div>
                  <div style={{ fontSize: 15, color: "var(--text)", lineHeight: 1.5 }}>{g.analysis.summary}</div>

                  {(g.analysis.context || []).length > 0 && (
                    <div style={{ marginTop: 15, padding: "13px 14px", borderRadius: 14, background: "rgba(122,138,94,.1)", border: "1px solid rgba(122,138,94,.24)" }}>
                      <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: ".35px", textTransform: "uppercase", color: "var(--accent-2-bright)", marginBottom: 8 }}>Context retained for the path</div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                        {(g.analysis.context || []).map((item, index) => (
                          <div key={`${item}-${index}`} style={{ display: "grid", gridTemplateColumns: "8px 1fr", gap: 8, fontSize: 13.5, lineHeight: 1.42, color: "#d8c9b6" }}>
                            <span style={{ width: 5, height: 5, borderRadius: "50%", background: "var(--accent-2-bright)", marginTop: 7 }} />
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {g.analysis.outcomes.length > 1 && (
                    <div style={{ marginTop: 14 }}>
                      <div style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 8 }}>This wording contains {g.analysis.outcomes.length} outcomes. Anchor stores one metric per goal; choose the one this goal will track.</div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {g.analysis.outcomes.map((outcome, index) => {
                          const selected = g.metric === outcome.metric && g.target === outcome.target && g.unit === outcome.unit;
                          return (
                            <button
                              key={`${outcome.metric}-${index}`}
                              onClick={() => dispatch({ type: "pickGoalMetric", metric: outcome })}
                              style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "11px 13px", borderRadius: 12, border: `1px solid ${selected ? "rgba(198,113,57,.68)" : "rgba(255,255,255,.1)"}`, background: selected ? "rgba(198,113,57,.14)" : "var(--surface-2)", color: "var(--text)", textAlign: "left" }}
                            >
                              <span style={{ width: 16, height: 16, flex: "none", borderRadius: "50%", border: `1.5px solid ${selected ? "var(--accent-bright)" : "var(--faint)"}`, display: "grid", placeItems: "center" }}>{selected ? <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--accent-bright)" }} /> : null}</span>
                              <span style={{ flex: 1, fontSize: 13.5 }}>{outcome.target ? `${outcome.target} ${outcome.unit}` : outcome.metric}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {g.analysis.missing.length > 0 && (
                    <div style={{ marginTop: 14, padding: "12px 14px", borderRadius: 12, background: "rgba(207,150,72,.1)", border: "1px solid rgba(207,150,72,.22)" }}>
                      <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: ".35px", textTransform: "uppercase", color: "#e0b46a", marginBottom: 6 }}>Still missing</div>
                      <div style={{ fontSize: 13.5, lineHeight: 1.5, color: "#d8c9b6" }}>{g.analysis.missing.join(" · ")}</div>
                    </div>
                  )}
                </div>
              )}
              <div style={{ fontSize: 15, color: "var(--muted)", lineHeight: 1.5, marginBottom: 18 }}>Confirm what Anchor extracted. Fill only what the original wording did not establish.</div>
              <div style={{ marginBottom: 15 }}>
                <label style={lbl}>WHAT DO YOU MEASURE?</label>
                <input value={g.metric} onChange={(e) => set("metric", e.target.value)} placeholder="e.g. active users, min per 5K" style={{ ...inp, marginTop: 7 }} />
              </div>
              <div style={{ display: "flex", gap: 11, marginBottom: 15 }}>
                <div style={{ flex: 1 }}>
                  <label style={lbl}>TODAY</label>
                  <input value={g.current} onChange={(e) => set("current", e.target.value)} inputMode="decimal" placeholder="40" style={{ ...inp, marginTop: 7 }} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={lbl}>TARGET</label>
                  <input value={g.target} onChange={(e) => set("target", e.target.value)} inputMode="decimal" placeholder="100" style={{ ...inp, marginTop: 7 }} />
                </div>
                <div style={{ width: 78 }}>
                  <label style={lbl}>UNIT</label>
                  <input value={g.unit} onChange={(e) => set("unit", e.target.value)} placeholder="users" style={{ ...inp, marginTop: 7, padding: "12px 10px" }} />
                </div>
              </div>
              <div style={{ marginBottom: 22 }}>
                <label style={lbl}>DEADLINE</label>
                <input type="date" min={localDate()} value={g.deadline || ""} onChange={(e) => set("deadline", e.target.value)} style={{ ...inp, marginTop: 7, colorScheme: "dark" }} />
              </div>
              <button disabled={!canNext(g) || asking} onClick={() => askAnchor("read_back")} style={{ ...primary, opacity: asking ? 0.6 : nextOpacity }}>
                {asking ? "Reading it back…" : "Review the commitment"}
              </button>
            </>
          )}

          {g.step === 3 && (
            <>
              <div style={{ ...bubble, padding: "20px 19px" }}>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".5px", textTransform: "uppercase", color: "#e08a5a", marginBottom: 10 }}>Neutral read-back</div>
                <div style={{ fontSize: 16, lineHeight: 1.55 }}>
                  {g.readback || <>You want <b>{g.name}</b> — from <b>{g.current}</b> to <b>{g.target} {g.unit}</b> by <b>{displayDate(g.deadline)}</b>. To fund it you&apos;ll ease off: <b>{g.tradeoff}</b>.</>}
                </div>
                <div style={{ fontSize: 15, lineHeight: 1.55, marginTop: 12, color: "#c9b9a6" }}>
                  Before generating checkpoints, Anchor will ask only for context that could materially change the path. Different goals need different milestone shapes.
                </div>
              </div>
              <button disabled={asking} onClick={startMilestoneGrill} style={{ ...primary, opacity: asking ? 0.6 : 1 }}>
                {asking ? "Finding the hard questions…" : "Grill the path"}
              </button>
              <button onClick={() => dispatch({ type: "rethinkGrill" })} style={{ width: "100%", padding: 14, marginTop: 10, background: "none", border: "none", fontSize: 15, color: "var(--muted)" }}>Rethink the brief</button>
            </>
          )}

          {g.step === 4 && (() => {
            const currentProbeIndex = Math.max(0, probes.length - 1);
            const probe = probes[currentProbeIndex] || LOCAL_PROBES[0];
            const answer = probeAnswers[currentProbeIndex] || "";
            return (
            <>
              <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".45px", textTransform: "uppercase", color: "var(--accent-2-bright)", marginBottom: 8 }}>Milestone context · question {currentProbeIndex + 1}</div>
              <h2 style={{ margin: "0 0 18px", fontSize: 26, lineHeight: 1.2 }}>Clarify {probe?.topic || "the path"}</h2>
              <div style={{ ...bubble, fontSize: 16.5 }}>{probe?.question}</div>
              <textarea
                value={answer}
                onChange={(event) => updateProbeAnswer(currentProbeIndex, event.target.value)}
                placeholder="Answer with the context Anchor cannot infer from the goal alone."
                style={{ ...inp, height: 118, resize: "none", lineHeight: 1.45 }}
              />
              <button
                disabled={answer.trim().length < 4 || asking}
                onClick={() => continueMilestoneGrill(false)}
                style={{ ...primary, marginTop: 14, opacity: answer.trim().length < 4 || asking ? 0.45 : 1 }}
              >
                {asking ? "Checking the context…" : "Answer & continue"}
              </button>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10 }}>
                <button disabled={answer.trim().length < 4 || asking} onClick={() => continueMilestoneGrill(true)} style={{ padding: "8px 2px", border: "none", background: "transparent", color: "var(--accent-2-bright)", opacity: answer.trim().length < 4 || asking ? 0.4 : 1 }}>Enough context — generate now</button>
                <button onClick={() => dispatch({ type: "saveGrillDraft" })} style={{ padding: "8px 2px", border: "none", background: "transparent", color: "var(--muted)" }}>Save &amp; close</button>
              </div>
            </>
            );
          })()}

          {g.step === 5 && (
            <>
              <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".45px", textTransform: "uppercase", color: "var(--accent-2-bright)", marginBottom: 8 }}>Milestone track</div>
              <h2 style={{ margin: "0 0 7px", fontSize: 26, lineHeight: 1.2 }}>The path Anchor will measure</h2>
              <div style={{ fontSize: 13.5, lineHeight: 1.5, color: "var(--muted)", marginBottom: 22 }}>Check-ins advance these automatically. A milestone closes only when the metric reaches its checkpoint.</div>

              <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 0, marginBottom: 20 }}>
                <div style={{ position: "absolute", top: 17, bottom: 17, left: 8, width: 1, background: "rgba(255,255,255,.13)" }} />
                {(g.milestones || []).map((milestone, index) => (
                  <div key={`${milestone.week}-${index}`} style={{ position: "relative", display: "grid", gridTemplateColumns: "18px 1fr auto", gap: 11, alignItems: "start", padding: "10px 0" }}>
                    <span style={{ position: "relative", zIndex: 1, width: 17, height: 17, borderRadius: "50%", background: index === 0 ? "var(--accent)" : "var(--surface-2)", border: `2px solid ${index === 0 ? "var(--accent-bright)" : "var(--faint)"}` }} />
                    <span>
                      <span style={{ display: "block", marginBottom: 3, fontSize: 10.5, fontWeight: 700, letterSpacing: ".35px", textTransform: "uppercase", color: milestone.completion === "manual" ? "var(--accent-2-bright)" : "var(--muted)" }}>{milestone.kind || "checkpoint"}</span>
                      <span style={{ display: "block", fontSize: 14.5, fontWeight: 700, color: "var(--text)", lineHeight: 1.3 }}>{milestone.title}</span>
                      <span style={{ display: "block", marginTop: 3, fontSize: 12, lineHeight: 1.4, color: "var(--muted)" }}>{milestone.target != null ? `${round(milestone.target)} ${g.unit}` : milestone.evidence}</span>
                    </span>
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: "#e0b46a", paddingTop: 2 }}>week {milestone.week}</span>
                  </div>
                ))}
              </div>

              <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 16, padding: "15px 16px", margin: "14px 0 16px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 12, color: "var(--muted)" }}>Pick a color</span>
                  <div style={{ display: "flex", gap: 8 }}>
                    {SWATCHES.map((c) => (
                      <button key={c} onClick={() => set("color", c)} style={{ width: 26, height: 26, borderRadius: "50%", background: c, border: `3px solid ${g.color === c ? "var(--text)" : "transparent"}`, padding: 0 }} />
                    ))}
                  </div>
                </div>
              </div>
              <button disabled={!g.milestones?.length} onClick={() => dispatch({ type: "acceptGoal" })} style={{ ...primary, opacity: g.milestones?.length ? 1 : 0.45 }}>Duel it into my goals</button>
              <button onClick={() => dispatch({ type: "rethinkGrill" })} style={{ width: "100%", padding: 14, marginTop: 10, background: "none", border: "none", fontSize: 15, color: "var(--muted)" }}>Rethink the brief</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const bubble: React.CSSProperties = { background: "var(--surface)", border: "1px solid rgba(198,113,57,.22)", color: "var(--text)", borderRadius: 18, padding: "18px 19px", marginBottom: 16, fontSize: 16, lineHeight: 1.5 };
const inp: React.CSSProperties = { width: "100%", padding: "12px 14px", border: "1px solid rgba(255,255,255,.12)", background: "var(--surface-2)", borderRadius: 12, fontSize: 15, outline: "none", color: "var(--text)" };
const lbl: React.CSSProperties = { fontSize: 12.5, fontWeight: 700, color: "var(--muted)", letterSpacing: ".3px" };
const primary: React.CSSProperties = { width: "100%", padding: 15, background: "var(--accent)", border: "none", borderRadius: 999, fontSize: 16, fontWeight: 700, color: "#fff", boxShadow: "0 8px 22px rgba(198,113,57,.3)" };
