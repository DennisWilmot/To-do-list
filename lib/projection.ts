import type { Goal } from "./types";

/** progress 0..1 toward target, direction-agnostic (works for up- or down-metrics) */
export function prog(g: Goal, v: number): number {
  const d = g.target - g.baseline;
  if (d === 0) return 0;
  return (v - g.baseline) / d;
}

export interface Projection {
  pLast: number;
  slope: number;
  pProj: number;
  projVal: number;
  onTrack: boolean;
  behind: boolean;
  remainingWeeks: number;
}

/** linear projection of current pace out to the deadline */
export function proj(g: Goal): Projection {
  const s = g.series;
  const n = s.length;
  const last = s[n - 1];
  const pLast = prog(g, last);
  const slope = n > 1 ? prog(g, last) - prog(g, s[n - 2]) : 0;
  const elapsedCheckins = Math.max(0, n - 1);
  const calendarRemaining = g.deadline
    ? Math.max(0, Math.ceil((new Date(`${g.deadline}T12:00:00`).getTime() - Date.now()) / 604800000))
    : Math.max(0, g.weeks - elapsedCheckins);
  const remainingWeeks = Math.min(Math.max(0, g.weeks), calendarRemaining);
  const pProj = Math.max(0, pLast + slope * remainingWeeks);
  const projVal = g.baseline + pProj * (g.target - g.baseline);
  return {
    pLast,
    slope,
    pProj,
    projVal,
    onTrack: pProj >= 0.985,
    behind: pProj < 0.75,
    remainingWeeks,
  };
}

export function round(v: number): number {
  return Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 10) / 10;
}

export function fmt(m: number): string {
  if (m < 60) return m + "m";
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? h + "h" + r : h + "h";
}

export function hrs(m: number): string {
  return (m / 60).toFixed(1) + "h";
}

/** SVG polyline geometry for one goal's projection chart */
export function chartGeometry(g: Goal) {
  const W = 300;
  const H = 70;
  const pad = 3;
  const p = proj(g);
  const totalW = Math.max(1, g.series.length - 1 + p.remainingWeeks);
  const y = (pp: number) => H - Math.max(0, Math.min(1.05, pp)) * (H - pad);
  const xw = (i: number) => (i / totalW) * W;
  const actualPts = g.series.map((v, i) => xw(i) + "," + y(prog(g, v)).toFixed(1)).join(" ");
  const lastI = g.series.length - 1;
  const lastX = xw(lastI);
  const lastY = y(p.pLast);
  const projPts = lastX.toFixed(1) + "," + lastY.toFixed(1) + " " + W + "," + y(p.pProj).toFixed(1);
  const pacePts = "0," + H + " " + W + "," + y(1).toFixed(1);
  return {
    actualPts, projPts, pacePts,
    lastX: lastX.toFixed(1), lastY: lastY.toFixed(1),
    cur: g.series[g.series.length - 1],
    proj: p,
  };
}
