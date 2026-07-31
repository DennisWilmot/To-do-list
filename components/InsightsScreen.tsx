"use client";

import { useStore } from "@/lib/store";
import { chartGeometry, prog, proj, round, hrs } from "@/lib/projection";
import { glow, statusOf } from "@/lib/theme";
import { milestoneDueDate, milestoneReached } from "@/lib/milestones";

export default function InsightsScreen() {
  const { state, dispatch } = useStore();
  const { data } = state;

  const grand = Object.values(data.week).reduce((a, b) => a + b, 0);
  let aligned = 0;
  data.goals.forEach((g) => (aligned += data.week[g.id] || 0));
  const pctOf = (v: number) => (grand ? Math.round((v / grand) * 100) : 0);
  const onTrackCount = data.goals.filter((g) => proj(g).onTrack).length;

  const maxTot = Math.max(1, ...data.trend.map((w) => w.a + w.u));
  const slipping = data.todos
    .filter((todo) => (todo.carriedDays || 0) > 0 || todo.dropped)
    .sort((a, b) => (b.carriedDays || 0) - (a.carriedDays || 0))
    .slice(0, 4);
  const reviewGoals = data.goals.filter((goal) => {
    const projection = proj(goal);
    const actual = pctOf(data.week[goal.id] || 0);
    return projection.behind || (grand > 0 && goal.weight - actual >= 10);
  });
  const milestoneRows = data.goals.flatMap((goal) =>
    (goal.milestones || []).map((milestone) => ({
      goal,
      milestone,
      reached: milestoneReached(goal, milestone),
      due: milestoneDueDate(goal, milestone),
    }))
  );
  const reachedMilestones = milestoneRows.filter((row) => row.reached).length;
  const upcomingMilestones = milestoneRows
    .filter((row) => !row.reached)
    .sort((a, b) => a.due.getTime() - b.due.getTime())
    .slice(0, 5);
  const milestoneDate = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });

  function exportData() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `anchor-backup-${new Date().toLocaleDateString("en-CA")}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importData(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const restored = JSON.parse(await file.text());
      if (!Array.isArray(restored.goals) || !Array.isArray(restored.todos)) throw new Error("Invalid backup");
      dispatch({ type: "hydrate", data: restored });
    } catch {
      window.alert("That file is not a valid Anchor backup.");
    } finally {
      event.target.value = "";
    }
  }

  function resetData() {
    if (window.confirm("Erase this device's Anchor data and start over? Export a JSON backup first if you need it.")) {
      dispatch({ type: "reset" });
    }
  }

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "6px 22px 110px" }}>
      <h1 style={{ margin: "6px 0 4px", fontSize: 33, letterSpacing: "-.5px" }}>Insights</h1>
      <p style={{ margin: "0 0 18px", fontSize: 13.5, lineHeight: 1.45, color: "var(--muted)" }}>
        Not how busy you were — whether you&apos;re going to <i>hit the outcomes</i>.
      </p>

      {data.goals.length === 0 && (
        <div style={{ ...panel, textAlign: "center", padding: "30px 22px" }}>
          <div style={{ fontFamily: "Caprasimo, serif", fontSize: 23, marginBottom: 8 }}>No outcome data yet.</div>
          <div style={{ fontSize: 13.5, lineHeight: 1.5, color: "var(--muted)", marginBottom: 16 }}>Add a measurable goal, check in weekly, and log time when tasks close.</div>
          <button onClick={() => dispatch({ type: "setTab", tab: "goals" })} style={{ padding: "11px 17px", borderRadius: 999, border: "none", background: "var(--accent)", color: "var(--text)", fontWeight: 700 }}>Create a goal</button>
        </div>
      )}

      {/* scorecards */}
      {data.goals.length > 0 && <div style={{ display: "flex", gap: 11, marginBottom: 18 }}>
        <div style={card()}>
          <div style={kicker}>On track</div>
          <div style={{ fontSize: 30, fontWeight: 800, marginTop: 5, color: "#9caf7a" }}>{onTrackCount}/{data.goals.length}</div>
          <div style={subnote}>goals projected to hit target</div>
        </div>
        <div style={card()}>
          <div style={kicker}>Aligned time</div>
          <div style={{ fontSize: 30, fontWeight: 800, marginTop: 5, color: "#e08a5a" }}>{pctOf(aligned)}%</div>
          <div style={subnote}>spent on goal work</div>
        </div>
      </div>}

      {milestoneRows.length > 0 && (
        <div style={panel}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 4 }}>
            <div style={panelKicker}>Milestone portfolio</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--accent-2-bright)" }}>{reachedMilestones}/{milestoneRows.length} reached</div>
          </div>
          <div style={panelSub}>The next measurable checkpoints across every goal</div>
          {upcomingMilestones.length ? upcomingMilestones.map(({ goal, milestone, due }) => {
            const overdue = due.getTime() < Date.now();
            return (
              <div key={milestone.id} style={{ display: "grid", gridTemplateColumns: "10px 1fr auto", gap: 10, alignItems: "center", padding: "10px 0", borderBottom: "1px solid var(--line-row)" }}>
                <span style={{ width: 9, height: 9, borderRadius: "50%", background: goal.color }} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 14, color: "var(--text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{milestone.title}</span>
                  <span style={{ display: "block", marginTop: 2, fontSize: 11.5, color: goal.color, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{goal.name}</span>
                </span>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: overdue ? "#e88a72" : "var(--muted)" }}>{overdue ? "late · " : ""}{milestoneDate.format(due)}</span>
              </div>
            );
          }) : <div style={{ fontSize: 13.5, color: "var(--accent-2-bright)" }}>Every milestone is reached.</div>}
        </div>
      )}

      {reviewGoals.length > 0 && (
        <div style={{ ...panel, background: "rgba(176,73,47,.08)", borderColor: "rgba(224,90,58,.24)" }}>
          <div style={{ ...panelKicker, color: "#e88a72" }}>Defend or re-weight</div>
          <div style={panelSub}>These goals are behind pace or receiving materially less time than declared.</div>
          {reviewGoals.map((goal) => <div key={goal.id} style={{ padding: "8px 0", borderBottom: "1px solid var(--line-row)", fontSize: 14, color: goal.color }}>{goal.name}</div>)}
          <button onClick={() => dispatch({ type: "startDuel", pending: null })} disabled={data.goals.length < 2} style={{ marginTop: 14, padding: "9px 14px", borderRadius: 999, border: "1px solid rgba(224,90,58,.3)", background: "transparent", color: "#e88a72", fontWeight: 700 }}>Re-weigh goals</button>
        </div>
      )}

      {/* 1. OUTCOME PROJECTION */}
      {data.goals.length > 0 && <div style={panel}>
        <div style={panelKicker}>Outcome projection</div>
        <div style={panelSub}>Solid = you · dashed = your pace projected · faint = target pace</div>
        {data.goals.map((g) => {
          const geo = chartGeometry(g);
          const st = statusOf(geo.proj.onTrack, geo.proj.behind);
          return (
            <div key={g.id} style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontSize: 14.5, fontWeight: 700, color: g.color }}>{g.name}</span>
                <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 999, color: st.fg, background: st.bg }}>{st.label}</span>
              </div>
              <svg viewBox="0 0 300 76" style={{ width: "100%", height: "auto", display: "block" }}>
                <line x1="0" y1="75" x2="300" y2="75" stroke="rgba(255,255,255,.09)" strokeWidth="1" />
                <polyline points={geo.pacePts} fill="none" stroke="rgba(255,255,255,.22)" strokeWidth="2" strokeDasharray="1 5" strokeLinecap="round" />
                <polyline points={geo.projPts} fill="none" stroke={g.color} strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" opacity=".7" />
                <polyline points={geo.actualPts} fill="none" stroke={g.color} strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx={geo.lastX} cy={geo.lastY} r="3.5" fill={g.color} />
              </svg>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 7, fontSize: 12, color: "var(--muted)" }}>
                <span>Now <b style={{ color: "var(--text)" }}>{round(geo.cur)}{g.unit}</b></span>
                <span>proj. {round(geo.proj.projVal)}{g.unit}</span>
                <span>Target <b style={{ color: "var(--text)" }}>{round(g.target)}{g.unit}</b></span>
              </div>
            </div>
          );
        })}
      </div>}

      {/* 2. INTENT vs REALITY */}
      {data.goals.length > 0 && <div style={panel}>
        <div style={panelKicker}>Intent vs. reality</div>
        <div style={panelSub}>Weight you assigned in the duel vs. the time you actually spent</div>
        {data.goals.map((g) => {
          const act = pctOf(data.week[g.id] || 0);
          const drift = act - g.weight;
          const over = drift > 0;
          const driftFg = Math.abs(drift) <= 6 ? "#9a8a7a" : over ? "#e0b46a" : "#e88a72";
          return (
            <div key={g.id} style={{ marginBottom: 15 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 6 }}>
                <span style={{ fontWeight: 700, color: g.color }}>{g.name}</span>
                <span style={{ fontWeight: 700, color: driftFg }}>{drift > 0 ? "+" : ""}{drift}% vs plan</span>
              </div>
              <div style={{ position: "relative", height: 9, borderRadius: 9, background: "rgba(255,255,255,.08)", marginBottom: 4 }}>
                <div style={{ position: "absolute", inset: 0, width: `${g.weight}%`, borderRadius: 9, background: "rgba(255,255,255,.16)" }} />
                <div style={{ position: "absolute", top: -2, bottom: -2, left: `calc(${g.weight}% - 1px)`, width: 2, background: "var(--text)", borderRadius: 2 }} />
              </div>
              <div style={{ height: 9, borderRadius: 9, background: "rgba(255,255,255,.05)", overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${act}%`, background: g.color, boxShadow: `0 0 8px ${glow(g.color)}` }} />
              </div>
            </div>
          );
        })}
        <div style={{ display: "flex", gap: 16, marginTop: 4, fontSize: 11, color: "var(--muted)" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 14, height: 3, background: "var(--text)", display: "inline-block", borderRadius: 2 }} />declared weight</span>
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 14, height: 9, background: "var(--accent)", display: "inline-block", borderRadius: 2 }} />actual time</span>
        </div>
      </div>}

      {/* 3. RETURN ON EFFORT */}
      {data.goals.length > 0 && <div style={panel}>
        <div style={panelKicker}>Return on effort</div>
        <div style={panelSub}>Hours you poured in vs. progress it bought — this week</div>
        {data.goals.map((g) => {
          const mins = data.week[g.id] || 0;
          const h = mins / 60;
          const n = g.series.length;
          const delta = n > 1 ? prog(g, g.series[n - 1]) - prog(g, g.series[n - 2]) : 0;
          const perHour = h > 0 ? delta / h : 0;
          let roi = "idle", roiFg = "#9a8a7a", roiBg = "rgba(255,255,255,.06)";
          if (h >= 0.5 && perHour >= 0.04) { roi = "high"; roiFg = "#9caf7a"; roiBg = "rgba(122,138,94,.18)"; }
          else if (h >= 0.5 && perHour >= 0.012) { roi = "fair"; roiFg = "#e0b46a"; roiBg = "rgba(207,150,72,.18)"; }
          else if (h >= 0.5) { roi = "low"; roiFg = "#e88a72"; roiBg = "rgba(224,90,58,.18)"; }
          return (
            <div key={g.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: "1px solid var(--line-row)" }}>
              <span style={{ width: 9, height: 9, borderRadius: "50%", background: g.color, flex: "none" }} />
              <span style={{ flex: 1, fontSize: 14.5, color: "var(--text)" }}>{g.name}</span>
              <span style={{ fontSize: 12.5, color: "var(--muted)", width: 54, textAlign: "right" }}>{hrs(mins)}</span>
              <span style={{ fontSize: 12, fontWeight: 700, padding: "3px 10px", borderRadius: 999, color: roiFg, background: roiBg, width: 78, textAlign: "center" }}>{roi}</span>
            </div>
          );
        })}
      </div>}

      {slipping.length > 0 && (
        <div style={panel}>
          <div style={panelKicker}>Frequently slipping</div>
          <div style={panelSub}>Open items carried forward and recently abandoned work</div>
          {slipping.map((todo) => (
            <div key={todo.id} style={{ display: "flex", gap: 10, alignItems: "baseline", padding: "9px 0", borderBottom: "1px solid var(--line-row)" }}>
              <span style={{ flex: 1, fontSize: 14 }}>{todo.text}</span>
              <span style={{ fontSize: 11.5, color: todo.dropped ? "#e88a72" : "#e0b46a" }}>{todo.dropped ? "dropped" : `${todo.carriedDays}d carried`}</span>
            </div>
          ))}
        </div>
      )}

      {/* 4. FOCUS OVER TIME */}
      {data.trend.length > 0 && <div style={{ ...panel, marginBottom: 0 }}>
        <div style={panelKicker}>Focus over time</div>
        <div style={panelSub}>Share of weekly hours on goals vs. errands/admin — last 8 weeks</div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 7, height: 96 }}>
          {data.trend.map((w, i) => (
            <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "flex-end", height: "100%", gap: 2 }}>
              <div style={{ height: `${Math.round((w.u / maxTot) * 84)}%`, background: "rgba(255,255,255,.12)", borderRadius: "3px 3px 0 0" }} />
              <div style={{ height: `${Math.round((w.a / maxTot) * 84)}%`, background: "var(--accent)", borderRadius: "0 0 3px 3px" }} />
              <div style={{ textAlign: "center", fontSize: 9, color: "var(--muted-2)", marginTop: 2 }}>w{i + 1}</div>
            </div>
          ))}
        </div>
      </div>}

      <div style={{ padding: "24px 2px 8px" }}>
        <div style={{ ...panelKicker, marginBottom: 7 }}>Your data</div>
        <div style={{ ...panelSub, marginBottom: 12 }}>Stored on this device. Keep a portable JSON backup whenever you want.</div>
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={exportData} style={{ flex: 1, padding: 12, borderRadius: 999, border: "1px solid rgba(122,138,94,.42)", background: "rgba(122,138,94,.12)", color: "var(--accent-2-bright)", fontWeight: 700 }}>Export JSON</button>
          <label style={{ flex: 1, padding: 12, borderRadius: 999, border: "1px solid var(--line)", background: "var(--surface)", color: "var(--muted)", fontWeight: 700, textAlign: "center", cursor: "pointer" }}>
            Import JSON
            <input type="file" accept="application/json,.json" onChange={importData} style={{ display: "none" }} />
          </label>
        </div>
        <button onClick={resetData} style={{ width: "100%", marginTop: 10, padding: 11, border: "none", background: "transparent", color: "#e88a72", fontWeight: 700 }}>Reset local workspace</button>
      </div>
    </div>
  );
}

const card = (): React.CSSProperties => ({ flex: 1, background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 16, padding: "14px 14px" });
const kicker: React.CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: ".4px", textTransform: "uppercase", color: "var(--muted)" };
const subnote: React.CSSProperties = { fontSize: 11.5, color: "var(--muted)", marginTop: 1 };
const panel: React.CSSProperties = { background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 18, padding: "18px 17px", marginBottom: 16, boxShadow: "0 4px 20px rgba(0,0,0,.35)" };
const panelKicker: React.CSSProperties = { fontSize: 12.5, fontWeight: 700, letterSpacing: ".4px", textTransform: "uppercase", color: "var(--muted)", marginBottom: 4 };
const panelSub: React.CSSProperties = { fontSize: 12, color: "var(--muted-2)", marginBottom: 16 };
