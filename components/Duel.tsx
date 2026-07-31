"use client";

import { useStore, duelWeights } from "@/lib/store";
import { glow } from "@/lib/theme";

export default function Duel() {
  const { state, dispatch } = useStore();
  const d = state.ui.duel;
  if (!d) return null;

  const doneAll = d.idx >= d.pairs.length;
  const progressLabel = doneAll ? "result" : `${Math.min(d.idx + 1, d.pairs.length)} of ${d.pairs.length}`;
  const barPct = d.pairs.length === 0 ? 100 : Math.round((Math.min(d.idx, d.pairs.length) / d.pairs.length) * 100);
  const regret = state.data.regret;
  const poolOf = (id: string) => d.pool.find((g) => g.id === id)!;

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 35, background: "var(--bg)", display: "flex", flexDirection: "column", animation: "fadeIn .2s ease" }}>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(120% 60% at 50% 0%,#8a3f1e 0%,#3d2318 34%,#1b1512 64%)", pointerEvents: "none" }} />
      <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", height: "100%", maxWidth: 430, width: "100%", margin: "0 auto" }}>
        <div style={{ height: "max(28px, env(safe-area-inset-top))", flex: "none" }} />
        <div style={{ flex: "none", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 20px 8px" }}>
          <button onClick={() => dispatch({ type: "cancelDuel" })} style={{ fontSize: 15, color: "var(--muted)", background: "none", border: "none" }}>Cancel</button>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".5px", textTransform: "uppercase", color: "#e08a5a" }}>Duel — {progressLabel}</span>
          <span style={{ width: 44 }} />
        </div>
        <div style={{ flex: "none", padding: "0 22px 14px" }}>
          <div style={{ height: 5, borderRadius: 5, background: "rgba(255,255,255,.1)", overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${barPct}%`, background: "var(--accent)", transition: "width .3s ease" }} />
          </div>
        </div>

        {!doneAll ? (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "6px 22px 24px" }}>
            <div style={{ textAlign: "center", marginBottom: 6 }}>
              <h2 style={{ margin: "8px 0 4px", fontSize: 26, lineHeight: 1.2 }}>A year from now,<br />which would sting more?</h2>
              <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>Pick the miss you&apos;d regret harder. No ties.</p>
            </div>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 16 }}>
              {(() => {
                const [aId, bId] = d.pairs[d.idx];
                const A = poolOf(aId);
                const B = poolOf(bId);
                return (
                  <>
                    <button onClick={() => dispatch({ type: "pickDuel", side: "a" })} style={duelCard(0.25)}>
                      <div style={cardHead}><span style={dot(A.color)} /><span style={kindLbl(A.color)}>{A.kind}</span></div>
                      <div style={regretTxt}>{regret[aId] || `Miss: ${A.name}`}</div>
                    </button>
                    <div style={{ textAlign: "center", fontFamily: "Caprasimo, serif", fontSize: 16, color: "var(--faint)" }}>vs</div>
                    <button onClick={() => dispatch({ type: "pickDuel", side: "b" })} style={duelCard(0.35)}>
                      <div style={cardHead}><span style={dot(B.color)} /><span style={kindLbl(B.color)}>{B.kind}</span></div>
                      <div style={regretTxt}>{regret[bId] || `Miss: ${B.name}`}</div>
                    </button>
                  </>
                );
              })()}
            </div>
          </div>
        ) : (
          <div style={{ flex: 1, overflowY: "auto", padding: "6px 22px 24px" }}>
            <h2 style={{ margin: "6px 0 4px", fontSize: 26 }}>Your weighting</h2>
            <p style={{ margin: "0 0 20px", fontSize: 13, color: "var(--muted)" }}>{d.pairs.length ? `Derived from ${d.pairs.length} face-offs — not a mood, a tally.` : "The first goal carries the full weight until another goal competes with it."}</p>
            {(() => {
              const w = duelWeights(d);
              const results = [...d.pool]
                .map((g) => ({ name: g.name, color: g.color, w: w[g.id] }))
                .sort((x, y) => y.w - x.w);
              return results.map((r) => (
                <div key={r.name} style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: r.color }}>{r.name}</span>
                    <span style={{ fontSize: 20, fontWeight: 800, color: "var(--text)" }}>{r.w}%</span>
                  </div>
                  <div style={{ height: 10, borderRadius: 10, background: "rgba(255,255,255,.08)", overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${r.w}%`, background: r.color, boxShadow: `0 0 8px ${glow(r.color)}`, transition: "width .5s ease" }} />
                  </div>
                </div>
              ));
            })()}
            <button onClick={() => dispatch({ type: "applyDuel" })} style={{ width: "100%", marginTop: 8, padding: 15, background: "var(--accent)", border: "none", borderRadius: 999, fontSize: 16, fontWeight: 700, color: "#fff", boxShadow: "0 8px 22px rgba(198,113,57,.35)" }}>
              {d.pending ? `Add ${d.pending.name} & save weights` : "Save these weights"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const duelCard = (delay: number): React.CSSProperties => ({
  textAlign: "left", background: "var(--surface)", border: "1.5px solid rgba(255,255,255,.09)", borderRadius: 20, padding: "20px 19px", animation: `duelIn ${0.25 + delay * 0.3}s ease`, boxShadow: "0 6px 22px rgba(0,0,0,.35)", width: "100%",
});
const cardHead: React.CSSProperties = { display: "flex", alignItems: "center", gap: 9, marginBottom: 9 };
const dot = (c: string): React.CSSProperties => ({ width: 10, height: 10, borderRadius: "50%", background: c, boxShadow: `0 0 9px ${c}` });
const kindLbl = (c: string): React.CSSProperties => ({ fontSize: 11, fontWeight: 700, letterSpacing: ".5px", textTransform: "uppercase", color: c });
const regretTxt: React.CSSProperties = { fontSize: 18.5, fontWeight: 700, lineHeight: 1.35, color: "var(--text)" };
