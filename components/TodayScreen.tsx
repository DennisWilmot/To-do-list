"use client";

import { useStore } from "@/lib/store";
import { fmt } from "@/lib/projection";
import { unColor } from "@/lib/theme";
import { CARE_BUCKET_ID, type Todo } from "@/lib/types";

export default function TodayScreen() {
  const { state, dispatch } = useStore();
  const { data, ui } = state;

  const goal = (id?: string | null) => data.goals.find((g) => g.id === id);
  const colorOf = (t: Todo) => t.goalId === CARE_BUCKET_ID ? "#b98497" : (t.goalId ? goal(t.goalId)?.color || unColor() : unColor());
  const tagOf = (t: Todo) => t.goalId === CARE_BUCKET_ID ? "Care" : (t.goalId ? goal(t.goalId)?.kind || "Goal removed" : "Unaligned");

  const open = data.todos.filter((t) => !t.done);
  const carried = open.filter((t) => t.carriedDays);
  const active = open.filter((t) => !t.carriedDays);
  const today = new Date().toLocaleDateString("en-CA");
  const closed = data.todos.filter((t) => t.done && (t.closedAt === today || (!t.closedAt && data.lastOpenedDate === today)));
  const rowPad = 13;
  const todayLabel = new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(new Date());

  const Row = ({ t }: { t: Todo }) => {
    const color = colorOf(t);
    return (
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: `${rowPad}px 0`, borderBottom: "1px solid var(--line-row)" }}>
        <button
          aria-label="Complete"
          onClick={() => dispatch({ type: "openComplete", id: t.id })}
          style={{ flex: "none", width: 23, height: 23, marginTop: 1, border: `2px solid ${color}`, background: "transparent", borderRadius: "50%", padding: 0, boxShadow: `0 0 9px ${color}55` }}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 16.5, lineHeight: 1.3 }}>{t.text}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 5 }}>
            <span style={{ fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 20, color, background: color + "22" }}>{tagOf(t)}</span>
            {t.carriedDays ? (
              <span style={{ fontSize: 11, color: "#e08a5a", fontWeight: 600 }}>
                {t.carriedDays === 1 ? "1 day old" : `${t.carriedDays} days old`}
              </span>
            ) : null}
          </div>
        </div>
        <button onClick={() => dispatch({ type: "openClose", id: t.id })} style={{ flex: "none", fontSize: 12, color: "var(--faint)", background: "none", border: "none", padding: "6px 2px" }}>
          drop
        </button>
      </div>
    );
  };

  return (
    <>
    <div style={{ flex: 1, overflowY: "auto", padding: "6px 22px 120px" }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", margin: "4px 0 2px" }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, letterSpacing: ".5px", textTransform: "uppercase", color: "var(--muted)" }}>{todayLabel}</div>
          <h1 style={{ margin: "2px 0 0", fontSize: 33, letterSpacing: "-.5px" }}>Today</h1>
        </div>
        <div style={{ textAlign: "right", fontSize: 12, lineHeight: 1.35, color: "var(--muted)" }}>
          <div><b style={{ color: "var(--text)" }}>{open.length}</b> open</div>
          <div><b style={{ color: "var(--text)" }}>{closed.length}</b> done</div>
        </div>
      </div>

      {data.checkinDue && (
        <button
          onClick={() => dispatch({ type: "setTab", tab: "goals" })}
          style={{ width: "100%", textAlign: "left", margin: "14px 0 2px", padding: "14px 16px", background: "linear-gradient(100deg,#c67139,#a8553f)", border: "none", borderRadius: 16, display: "flex", alignItems: "center", gap: 12, boxShadow: "0 8px 24px rgba(198,113,57,.3)" }}
        >
          <span style={{ fontSize: 22 }}>◔</span>
          <span style={{ flex: 1 }}>
            <span style={{ display: "block", fontSize: 15, fontWeight: 700, color: "#fff" }}>Weekly check-in due</span>
            <span style={{ fontSize: 12.5, color: "#f7e2cf" }}>Log this week&apos;s numbers to unlock new to-dos</span>
          </span>
          <span style={{ fontSize: 20, color: "#fff" }}>›</span>
        </button>
      )}

      {carried.length > 0 && (
        <>
          <div style={{ margin: "20px 0 6px", display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, letterSpacing: ".4px", textTransform: "uppercase", color: "#e08a5a" }}>Carried over</span>
            <span style={{ flex: 1, height: 1, background: "rgba(224,138,90,.25)" }} />
            <span style={{ fontSize: 11, color: "#e08a5a" }}>complete or drop</span>
          </div>
          {carried.map((t) => <Row key={t.id} t={t} />)}
        </>
      )}

      <div style={{ margin: "22px 0 6px", fontSize: 12.5, fontWeight: 700, letterSpacing: ".4px", textTransform: "uppercase", color: "var(--muted)" }}>On the list</div>
      {active.map((t) => <Row key={t.id} t={t} />)}
      {open.length === 0 && (
        <div style={{ padding: "28px 0 16px", textAlign: "center", color: "var(--muted)" }}>
          <div style={{ fontFamily: "Caprasimo, serif", fontSize: 22, color: "var(--text)", marginBottom: 7 }}>The list is clear.</div>
          <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>Capture what needs doing below. Anchor will ask what it serves.</div>
          {data.goals.length === 0 && (
            <button onClick={() => dispatch({ type: "setTab", tab: "goals" })} style={{ marginTop: 16, padding: "10px 16px", borderRadius: 999, border: "1px solid rgba(122,138,94,.42)", background: "rgba(122,138,94,.12)", color: "var(--accent-2-bright)", fontWeight: 700 }}>Set the first goal</button>
          )}
        </div>
      )}

      {closed.length > 0 && (
        <>
          <div style={{ margin: "26px 0 6px", fontSize: 12.5, fontWeight: 700, letterSpacing: ".4px", textTransform: "uppercase", color: "var(--muted-2)" }}>Closed today</div>
          {closed.map((t) => (
            <div key={t.id} style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "9px 0", opacity: 0.55 }}>
              <div style={{ flex: "none", width: 23, height: 23, marginTop: 1, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: t.dropped ? "#3a2e24" : "var(--accent)", color: t.dropped ? "#9a8a7a" : "#fff", fontSize: 13 }}>
                {t.dropped ? "✕" : "✓"}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 16, lineHeight: 1.3, textDecoration: "line-through", textDecorationColor: "#6f6153" }}>{t.text}</div>
                <div style={{ fontSize: 11.5, color: "#9a8a7a", marginTop: 3 }}>
                  {t.dropped ? `Dropped — ${t.reason}` : t.timeSpent ? `Done · ${fmt(t.timeSpent)}` : "Done"}
                </div>
              </div>
            </div>
          ))}
        </>
      )}
    </div>

      {/* composer */}
      <div className="today-composer" style={{ position: "absolute", zIndex: 4, left: 0, right: 0, bottom: "calc(72px + env(safe-area-inset-bottom) + var(--keyboard-height, 0px))", padding: "12px 18px", pointerEvents: "none" }}>
        <div style={{ maxWidth: 430, margin: "0 auto", pointerEvents: "auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, background: "var(--surface-2)", border: "1px solid rgba(198,113,57,.32)", borderRadius: 999, padding: "12px 18px", boxShadow: "0 6px 26px rgba(0,0,0,.5)" }}>
            <span style={{ fontSize: 20, color: "var(--accent)", lineHeight: 1 }}>+</span>
            <input
              value={ui.draft}
              onChange={(e) => dispatch({ type: "setDraft", v: e.target.value })}
              onKeyDown={(e) => { if (e.key === "Enter") dispatch({ type: "submitDraft" }); }}
              placeholder={data.checkinDue ? "Check in to add new to-dos" : "New to-do"}
              disabled={data.checkinDue}
              style={{ flex: 1, border: "none", outline: "none", fontSize: 16.5, background: "transparent", color: "var(--text)", opacity: data.checkinDue ? 0.65 : 1 }}
            />
            {ui.draft.trim().length > 0 && (
              <button onClick={() => dispatch({ type: "submitDraft" })} style={{ flex: "none", fontSize: 14, fontWeight: 700, color: "#e08a5a", background: "none", border: "none" }}>Add</button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
