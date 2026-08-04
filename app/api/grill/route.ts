import { NextResponse } from "next/server";
import context from "@/data/anchor-context.json";
import type { GoalAnalysis, GoalMetricCandidate, MilestoneDraft, MilestoneInsight, MilestoneProbe } from "@/lib/types";

export const runtime = "nodejs";

type GrillRequest = {
  title?: string;
  retainedContext?: string[];
  deadline?: string;
  currentDate?: string;
  currentTime?: string;
  timeZone?: string;
} & (
  | { mode: "analyze_goal"; name: string; goals: string[] }
  | { mode: "pressure_test"; name: string; goals: string[] }
  | { mode: "probe_milestones"; name: string; tradeoff: string; metric: string; current: string; target: string; unit: string; weeks: string; goals: string[]; insights?: MilestoneInsight[] }
  | { mode: "plan_milestones"; name: string; metric: string; current: string; target: string; unit: string; weeks: string; goals: string[]; insights?: MilestoneInsight[] }
  | {
      mode: "read_back";
      name: string;
      tradeoff: string;
      metric: string;
      current: string;
      target: string;
      unit: string;
      weeks: string;
      goals: string[];
    }
);

function fallbackText(body: Extract<GrillRequest, { mode: "pressure_test" | "read_back" }>): string {
  const label = body.title?.trim() || body.name.trim().split(/[.!?\n]/)[0]?.slice(0, 80) || "this goal";
  if (body.mode === "pressure_test") {
    const existing = body.goals.length
      ? ` while still carrying ${body.goals.length} other active goal${body.goals.length === 1 ? "" : "s"}`
      : "";
    return `What will you deliberately stop or spend less time on to make room for “${label}”${existing}?`;
  }
  return `You are proposing “${label}”: move ${body.metric} from ${body.current} to ${body.target} ${body.unit} by ${body.deadline || `the next ${body.weeks} weeks`} while retaining the stated constraints and approach. You said you will fund it by reducing “${body.tradeoff}”; the unresolved question is whether that trade-off frees enough time consistently.`;
}

const MONTHS: Record<string, number> = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
};

function resolveDeadline(source: string, todayValue?: string): string {
  const iso = source.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) return iso[0];
  const today = new Date(`${todayValue || new Date().toISOString().slice(0, 10)}T12:00:00Z`);
  const lower = source.toLowerCase();
  for (const [name, month] of Object.entries(MONTHS)) {
    const match = lower.match(new RegExp(`(?:end of|by|in|before|on)?\\s*${name}\\s*(20\\d{2})?`));
    if (!match) continue;
    let year = match[1] ? Number(match[1]) : today.getUTCFullYear();
    if (!match[1] && month < today.getUTCMonth()) year += 1;
    const explicitDay = lower.match(new RegExp(`${name}\\s+([0-3]?\\d)(?:st|nd|rd|th)?(?:,?\\s*${year})?\\b`));
    const day = explicitDay ? Number(explicitDay[1]) : new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  return "";
}

function extractHourlyRate(source: string): GoalMetricCandidate | null {
  const rateSuffix = String.raw`(?:\/\s*(?:hr|hour)|per\s+hour)`;
  const current = source.match(new RegExp(String.raw`(?:current(?:ly)?(?:\s+rate)?|rate\s+(?:is|now)|from)\D{0,35}\$?\s*(\d+(?:\.\d+)?)\s*${rateSuffix}`, "i"));
  const target = source.match(new RegExp(String.raw`(?:reach|raise(?:\s+it)?\s+to|get\s+to|target(?:\s+is)?|want(?:\s+to)?(?:\s+reach)?)\D{0,30}\$?\s*(\d+(?:\.\d+)?)\s*${rateSuffix}`, "i"));
  if (!current && !target) return null;
  const organization = source.match(/(?:at|with)\s+([A-Z][\w.-]+(?:\s+[A-Z][\w.-]+){0,2})/)?.[1];
  return {
    metric: organization ? `hourly rate at ${organization}` : "hourly rate",
    current: current?.[1] || "",
    target: target?.[1] || "",
    unit: source.includes("$") ? "USD/hour" : "per hour",
  };
}

function roundMilestone(value: number): number {
  return Math.abs(value) >= 10 ? Math.round(value) : Math.round(value * 10) / 10;
}

function fallbackMilestones(body: Extract<GrillRequest, { mode: "plan_milestones" }>): MilestoneDraft[] {
  const current = Number(body.current);
  const target = Number(body.target);
  const weeks = Math.max(1, Number.parseInt(body.weeks) || 1);
  const contextual: MilestoneDraft[] = (body.insights || []).filter((item) => item.answer.trim()).slice(0, 3).map((item, index) => ({
    title: `Establish ${item.topic}`,
    week: Math.max(1, Math.round(weeks * ((index + 1) / 5))),
    kind: item.topic,
    evidence: `Observable confirmation of: ${item.answer}`,
    completion: "manual",
  }));
  if (contextual.length < 2 && weeks > 2) {
    const value = roundMilestone(current + (target - current) * 0.6);
    contextual.push({ title: `Reach ${value} ${body.unit}`, target: value, week: Math.max(1, Math.round(weeks * 0.7)), kind: "progress", completion: "goal_metric" });
  }
  return [...contextual, { title: `Reach ${target} ${body.unit}`, target, week: weeks, kind: "target", completion: "goal_metric" }];
}

function fallbackProbe(body: Extract<GrillRequest, { mode: "probe_milestones" }>): { done: boolean; question?: MilestoneProbe } {
  const questions: MilestoneProbe[] = [
    { topic: "starting point", question: "What is already working or already built that this plan should start from?" },
    { topic: "path", question: `What do you currently believe will move ${body.metric} from ${body.current} to ${body.target} ${body.unit}?` },
    { topic: "definition of progress", question: "Besides the final number, what would make an intermediate stage meaningfully complete?" },
  ];
  const next = questions[body.insights?.length || 0];
  return next ? { done: false, question: next } : { done: true };
}

function parseProbe(value: string): { done: boolean; question?: MilestoneProbe } | null {
  try {
    const cleaned = value.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    if (parsed.done === true) return { done: true };
    const question = cleanString(parsed.question);
    if (question.length < 8) return null;
    return {
      done: false,
      question: { topic: cleanString(parsed.topic) || "context", question: question.endsWith("?") ? question : `${question}?` },
    };
  } catch {
    return null;
  }
}

function parseMilestones(value: string, body: Extract<GrillRequest, { mode: "plan_milestones" }>): MilestoneDraft[] | null {
  try {
    const cleaned = value.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    if (!Array.isArray(parsed.milestones)) return null;
    const current = Number(body.current);
    const target = Number(body.target);
    const weeks = Math.max(1, Number.parseInt(body.weeks) || 1);
    const seenWeeks = new Set<number>();
    const milestones = parsed.milestones
      .map((item) => {
        const row = item && typeof item === "object" ? item as Record<string, unknown> : {};
        const rawTarget = row.target == null || row.target === "" ? undefined : Number(row.target);
        const kind = cleanString(row.kind) || "checkpoint";
        const completion = cleanString(row.completion) === "manual" || rawTarget == null ? "manual" as const : "goal_metric" as const;
        return {
          title: cleanString(row.title),
          target: rawTarget,
          week: Math.round(Number(row.week)),
          kind,
          evidence: cleanString(row.evidence),
          completion,
        };
      })
      .filter((milestone) => milestone.title && milestone.week >= 1 && milestone.week <= weeks && (milestone.completion === "manual" || Number.isFinite(milestone.target)))
      .sort((a, b) => a.week - b.week)
      .filter((milestone) => {
        if (seenWeeks.has(milestone.week)) return false;
        seenWeeks.add(milestone.week);
        if (milestone.week === weeks) return false;
        if (milestone.completion === "manual") return Boolean(milestone.evidence);
        return target >= current
          ? milestone.target! > current && milestone.target! < target
          : milestone.target! < current && milestone.target! > target;
      })
      .slice(0, 4);
    return [...milestones, { title: `Reach ${target} ${body.unit}`, target, week: weeks, kind: "target", completion: "goal_metric" }];
  } catch {
    return null;
  }
}

function fallbackAnalysis(body: Extract<GrillRequest, { mode: "analyze_goal" }>): GoalAnalysis {
  const numberPattern = /(?:\$\s*)?\d[\d,.]*(?:\s*[kKmM])?\s*(?:in\s+)?([a-zA-Z][a-zA-Z -]{1,30})?/g;
  const hourlyRate = extractHourlyRate(body.name);
  const outcomes: GoalMetricCandidate[] = hourlyRate ? [hourlyRate] : [];
  if (!hourlyRate) {
    for (const match of body.name.matchAll(numberPattern)) {
      const raw = match[0].trim();
      const target = raw.match(/[\d,.]+(?:\s*[kKmM])?/)?.[0]?.replace(/,/g, "") || "";
      const unit = (match[1] || (raw.startsWith("$") ? "monthly revenue" : "outcome")).trim();
      if (target && !outcomes.some((outcome) => outcome.target === target && outcome.unit === unit)) {
        outcomes.push({ metric: unit, current: "", target, unit });
      }
    }
  }
  const organization = hourlyRate?.metric.match(/ at (.+)$/)?.[1];
  const title = hourlyRate?.target
    ? `Reach ${hourlyRate.unit === "USD/hour" ? "$" : ""}${hourlyRate.target}/hr${organization ? ` at ${organization}` : ""}`
    : body.name.trim().split(/[.!?\n]/)[0]?.slice(0, 80) || "Untitled goal";
  const deadlineDate = resolveDeadline(body.name, body.currentDate);
  return {
    title,
    summary: outcomes.length
      ? `The full brief is retained; Anchor found ${outcomes.length} measurable outcome${outcomes.length === 1 ? "" : "s"} and separated what can be tracked from the context that should shape the path.`
      : "The full brief is retained, but Anchor did not find a complete measurable outcome in the wording.",
    context: body.name.split(/\n+|(?<=[.!?])\s+/).map((item) => item.trim()).filter(Boolean).slice(0, 6),
    outcomes: outcomes.slice(0, 3),
    missing: [...(outcomes.some((outcome) => outcome.current) ? [] : ["current baseline"]), ...(deadlineDate ? [] : ["deadline"])],
    compound: outcomes.length > 1,
    question: `What will you deliberately stop or spend less time on to make room for “${title}”?`,
    deadlineDate,
    deadlineWeeks: "",
  };
}

function cleanString(value: unknown): string {
  return typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";
}

function normalizeUnit(metric: string, unit: string, source: string): string {
  const metricLower = metric.toLowerCase();
  const unitLower = unit.toLowerCase();
  if (source.includes("$") && (unitLower.includes("hour") || metricLower.includes("hour") || /\$\s*\d+(?:\.\d+)?\s*\/\s*(?:hr|hour)/i.test(source))) return "USD/hour";
  if ((unitLower === "weekly" || unitLower === "week") && metricLower.includes("learner")) return "learners/week";
  if ((unitLower === "monthly" || unitLower === "month") && metricLower.includes("revenue")) {
    return source.includes("$") ? "USD/month" : "revenue/month";
  }
  return unit;
}

function parseAnalysis(value: string, body: Extract<GrillRequest, { mode: "analyze_goal" }>): GoalAnalysis | null {
  try {
    const cleaned = value.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    let outcomes = Array.isArray(parsed.outcomes)
      ? parsed.outcomes
          .slice(0, 3)
          .map((item) => {
            const row = item && typeof item === "object" ? item as Record<string, unknown> : {};
            const metric = cleanString(row.metric);
            const unit = cleanString(row.unit);
            return {
              metric,
              current: cleanString(row.current),
              target: cleanString(row.target),
              unit: normalizeUnit(metric, unit, body.name),
            };
          })
          .filter((outcome) => outcome.metric || outcome.target || outcome.unit)
      : [];
    const hourlyRate = extractHourlyRate(body.name);
    if (hourlyRate?.current && hourlyRate.target) outcomes = [hourlyRate];
    let missing = Array.isArray(parsed.missing)
      ? parsed.missing.map(cleanString).filter(Boolean).slice(0, 6)
      : [];
    const question = cleanString(parsed.question);
    const retainedContext = Array.isArray(parsed.context)
      ? parsed.context.map(cleanString).filter(Boolean).slice(0, 8)
      : [];
    const deadlineDate = cleanString(parsed.deadlineDate) || resolveDeadline(body.name, body.currentDate);
    const hasCurrent = outcomes.some((outcome) => outcome.current !== "");
    const hasTarget = outcomes.some((outcome) => outcome.target !== "");
    const hasUnit = outcomes.some((outcome) => outcome.unit !== "");
    missing = missing.filter((item) => {
      const field = item.toLowerCase();
      if (hasCurrent && /(current|baseline|today)/.test(field)) return false;
      if (hasTarget && /target/.test(field)) return false;
      if (hasUnit && /(unit|currency|cadence)/.test(field)) return false;
      if (deadlineDate && /(deadline|date|month|year)/.test(field)) return false;
      return true;
    });
    return {
      title: cleanString(parsed.title) || body.name.trim().split(/[.!?\n]/)[0]?.slice(0, 80) || "Untitled goal",
      summary: cleanString(parsed.summary) || "Anchor retained the full brief, extracted what is explicit, and left absent measurement fields blank.",
      context: retainedContext,
      outcomes,
      missing,
      compound: Boolean(parsed.compound) || outcomes.length > 1,
      question: question.endsWith("?") ? question : `${question || `What will you give up to make room for “${body.name}”`}?`,
      deadlineDate,
      deadlineWeeks: cleanString(parsed.deadlineWeeks),
    };
  } catch {
    return null;
  }
}

/** Keep model drift from changing the product's one-question / two-sentence contract. */
function enforceFormat(mode: "pressure_test" | "read_back", value: string): string {
  const text = value.replace(/\s+/g, " ").trim();
  const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map((part) => part.trim()) || [];
  if (mode === "pressure_test") {
    const question = sentences.find((sentence) => sentence.endsWith("?")) || sentences[0] || text;
    return question.endsWith("?") ? question : `${question.replace(/[.!]+$/, "")}?`;
  }
  return sentences.slice(0, 2).join(" ") || text;
}

export async function POST(request: Request) {
  let body: GrillRequest;
  try {
    body = (await request.json()) as GrillRequest;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (!body?.mode || !body.name?.trim()) {
    return NextResponse.json({ error: "A goal name is required." }, { status: 400 });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    if (body.mode === "analyze_goal") {
      return NextResponse.json({ analysis: fallbackAnalysis(body), scripted: true });
    }
    if (body.mode === "probe_milestones") {
      return NextResponse.json({ probe: fallbackProbe(body), scripted: true });
    }
    if (body.mode === "plan_milestones") {
      return NextResponse.json({ milestones: fallbackMilestones(body), scripted: true });
    }
    return NextResponse.json({ text: fallbackText(body), scripted: true });
  }

  const model = process.env.OPENROUTER_MODEL || "anthropic/claude-opus-4.8";
  const detail =
    body.mode === "analyze_goal"
      ? [
          `Proposed goal: ${body.name}`,
          `Existing goals: ${body.goals.join("; ") || "none"}`,
          `Current local date: ${body.currentDate || new Date().toISOString().slice(0, 10)}`,
          `Current local time: ${body.currentTime || "not supplied"}`,
          `User time zone: ${body.timeZone || "not supplied"}`,
          "JSON contract:",
          '{"title":"compact 3-8 word label","summary":"neutral read-back of the whole brief, not only its metrics","context":["durable non-metric fact, constraint, mechanism, assumption, history, preference, or quality bar"],"outcomes":[{"metric":"what changes","current":"explicit baseline or empty string","target":"numeric target or empty string","unit":"plain unit including cadence"}],"missing":["specific missing measurement field"],"compound":false,"question":"one concrete opportunity-cost question","deadlineDate":"YYYY-MM-DD resolved from the wording, or empty string","deadlineWeeks":"legacy integer only when wording is explicitly relative weeks"}',
          "Treat the proposed goal as a full brief. Preserve every fact that could change the strategy or milestone path in context; do not discard it merely because it is not numeric. Do not repeat extracted metric fields in context.",
          "If the wording includes multiple targets, return them as separate outcomes. Do not convert 10,000 to 10 or drop cadence words such as weekly or monthly.",
          "Extract every fact already stated anywhere in the brief, including conversational wording. Never list a field as missing when you populated it. Resolve relative dates using the supplied local date. A month-only deadline means the final calendar day of that month; 'end of September' means September 30. Return the resolved deadline as an actual YYYY-MM-DD date.",
        ].join("\n")
      : body.mode === "plan_milestones"
      ? [
          `Goal: ${body.name}`,
          `Compact label: ${body.title || "not generated"}`,
          `Retained context: ${(body.retainedContext || []).join("; ") || "none beyond the full brief"}`,
          `Metric: ${body.metric}`,
          `Current: ${body.current} ${body.unit}`,
          `Target: ${body.target} ${body.unit}`,
          `Deadline date: ${body.deadline || "not supplied"} (${body.weeks} weeks from now)`,
          `Clarification answers:\n${(body.insights || []).map((item) => `${item.topic}: ${item.question}\nAnswer: ${item.answer}`).join("\n\n") || "none"}`,
          "JSON contract:",
          '{"milestones":[{"title":"brief checkpoint title","kind":"short goal-specific category","target":25,"week":3,"evidence":"observable definition of done","completion":"manual|goal_metric"}]}',
          "Use the full brief and retained context as planning inputs, not decoration. Every contextual constraint, mechanism, quality bar, and known starting asset that changes the path must influence the checkpoints or their evidence. Use manual completion when a checkpoint is not determined by the chosen goal metric; omit target for those. Use goal_metric only when the checkpoint is reached through the chosen metric. Let the answers determine the sequence and spacing. The last milestone must use the exact target and deadline week.",
        ].join("\n")
      : body.mode === "probe_milestones"
      ? [
          `Goal: ${body.name}`,
          `Compact label: ${body.title || "not generated"}`,
          `Retained context: ${(body.retainedContext || []).join("; ") || "none beyond the full brief"}`,
          `Metric: ${body.metric}`,
          `Current: ${body.current} ${body.unit}`,
          `Target: ${body.target} ${body.unit}`,
          `Deadline date: ${body.deadline || "not supplied"} (${body.weeks} weeks from now)`,
          `Declared trade-off: ${body.tradeoff}`,
          `Questions already answered:\n${(body.insights || []).map((item) => `${item.topic}: ${item.question}\nAnswer: ${item.answer}`).join("\n\n") || "none"}`,
          "JSON contract:",
          '{"done":false,"topic":"why this missing context matters","question":"one goal-specific question"} OR {"done":true}',
          "Return done=true when another answer would not materially change the milestone plan. Otherwise ask exactly one highest-value unanswered question. There is no required or maximum question count.",
        ].join("\n")
      : body.mode === "pressure_test"
      ? `Proposed goal: ${body.name}\nExisting goals: ${body.goals.join("; ") || "none"}`
      : `Full goal brief: ${body.name}\nCompact label: ${body.title || "not generated"}\nRetained context: ${(body.retainedContext || []).join("; ") || "none beyond the full brief"}\nMetric: ${body.metric}\nCurrent: ${body.current} ${body.unit}\nTarget: ${body.target} ${body.unit}\nDeadline date: ${body.deadline || "not supplied"}\nStated trade-off: ${body.tradeoff}\nCurrent local date/time: ${body.currentDate || "unknown"} ${body.currentTime || ""} (${body.timeZone || "unknown time zone"})\nExisting goals: ${body.goals.join("; ") || "none"}`;

  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
        "X-Title": "Anchor"
      },
      body: JSON.stringify({
        model,
        temperature: body.mode === "analyze_goal" ? 0.1 : (body.mode === "plan_milestones" || body.mode === "probe_milestones") ? 0.2 : 0.35,
        max_tokens: body.mode === "analyze_goal" ? 700 : body.mode === "plan_milestones" ? 900 : body.mode === "probe_milestones" ? 420 : 260,
        ...((body.mode === "analyze_goal" || body.mode === "plan_milestones" || body.mode === "probe_milestones") ? { response_format: { type: "json_object" } } : {}),
        messages: [
          {
            role: "system",
            content: [
              `${context.role}.`,
              ...context.principles,
              `Tone: ${context.voice.tone.join(", ")}.`,
              `Avoid: ${context.voice.avoid.join(", ")}.`,
              context.prompts[body.mode]
            ].join("\n")
          },
          { role: "user", content: detail }
        ]
      })
    });

    if (!response.ok) {
      const message = await response.text();
      console.error("OpenRouter error", response.status, message.slice(0, 500));
      if (body.mode === "analyze_goal") {
        return NextResponse.json({ analysis: fallbackAnalysis(body), scripted: true });
      }
      if (body.mode === "probe_milestones") {
        return NextResponse.json({ probe: fallbackProbe(body), scripted: true });
      }
      if (body.mode === "plan_milestones") {
        return NextResponse.json({ milestones: fallbackMilestones(body), scripted: true });
      }
      return NextResponse.json({ text: fallbackText(body), scripted: true });
    }

    const result = await response.json();
    const text = result?.choices?.[0]?.message?.content?.trim();
    if (body.mode === "analyze_goal") {
      const analysis = text ? parseAnalysis(text, body) : null;
      return NextResponse.json({ analysis: analysis || fallbackAnalysis(body), scripted: !analysis });
    }
    if (body.mode === "probe_milestones") {
      const probe = text ? parseProbe(text) : null;
      return NextResponse.json({ probe: probe || fallbackProbe(body), scripted: !probe });
    }
    if (body.mode === "plan_milestones") {
      const milestones = text ? parseMilestones(text, body) : null;
      return NextResponse.json({ milestones: milestones || fallbackMilestones(body), scripted: !milestones });
    }
    return NextResponse.json({ text: text ? enforceFormat(body.mode, text) : fallbackText(body), scripted: !text });
  } catch (error) {
    console.error("OpenRouter request failed", error);
    if (body.mode === "analyze_goal") {
      return NextResponse.json({ analysis: fallbackAnalysis(body), scripted: true });
    }
    if (body.mode === "probe_milestones") {
      return NextResponse.json({ probe: fallbackProbe(body), scripted: true });
    }
    if (body.mode === "plan_milestones") {
      return NextResponse.json({ milestones: fallbackMilestones(body), scripted: true });
    }
    return NextResponse.json({ text: fallbackText(body), scripted: true });
  }
}
