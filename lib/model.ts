// Mesin model prototipe: IKP ilustratif, proyeksi NSFD, skenario return,
// optimisasi robust CVaR (Wasserstein, reformulasi LP), dan proyeksi kekayaan.
import solver from "javascript-lp-solver";
import { ASSETS, CORR, EVENTS, type Asset } from "./data";

// ---------- RNG deterministik ----------
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(r: () => number) {
  const u = Math.max(r(), 1e-12), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function cholesky(A: number[][]) {
  const n = A.length, L = A.map(() => Array(n).fill(0));
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= i; j++) {
      let s = A[i][j];
      for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
      L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j][j];
    }
  return L;
}

// ---------- IKP ilustratif (0–100) ----------
export interface IkpPoint { date: string; value: number; event?: string }

export function buildIkp(): IkpPoint[] {
  const r = mulberry32(2026);
  const start = new Date("2025-07-01"), end = new Date("2026-11-30");
  const out: IkpPoint[] = [];
  let noise = 0, level = 0;
  const evMap = new Map(EVENTS.map((e) => [e.date, e]));
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const iso = d.toISOString().slice(0, 10);
    noise = 0.85 * noise + 0.15 * gauss(r);
    level *= 0.93; // peluruhan perhatian publik
    const ev = evMap.get(iso);
    if (ev) level += ev.shock * 55;
    const trend = (d.getTime() - start.getTime()) / (end.getTime() - start.getTime()); // ketidaktentuan berlapis sepanjang 2026
    const v = 22 + 14 * trend + level + 4 * noise;
    out.push({ date: iso, value: Math.max(2, Math.min(100, v)), event: ev?.title });
  }
  return out;
}

// ---------- Proyeksi difusi sentimen dengan skema NSFD (model S–P–N–R) ----------
export interface NsfdParams { Lambda: number; beta: number; kappa: number; p: number; delta: number; mu: number }
export const NSFD_DEFAULT: NsfdParams = { Lambda: 0.02, beta: 0.55, kappa: 2.0, p: 0.3, delta: 0.25, mu: 0.02 };

/** Skema NSFD ala Mickens: penyebut tak-standar menjaga positivitas untuk sembarang h. */
export function nsfdProject(ikpNow: number, days = 20, prm: NsfdParams = NSFD_DEFAULT, h = 1) {
  // inisialisasi kompartemen dari IKP saat ini (proporsi populasi)
  const active = Math.min(0.6, ikpNow / 160);
  let S = 1 - active - 0.1, P = active * prm.p, N = active * (1 - prm.p), R = 0.1;
  const path: number[] = [];
  for (let n = 0; n < days; n++) {
    const I = P + N;
    const inc = (prm.beta * I) / (1 + prm.kappa * I);
    const S1 = (S + h * prm.Lambda) / (1 + h * (inc + prm.mu));
    const P1 = (P + h * prm.p * inc * S1) / (1 + h * (prm.delta + prm.mu));
    const N1 = (N + h * (1 - prm.p) * inc * S1) / (1 + h * (prm.delta + prm.mu));
    const R1 = (R + h * prm.delta * (P1 + N1)) / (1 + h * prm.mu);
    S = S1; P = P1; N = N1; R = R1;
    const negShare = N / Math.max(P + N, 1e-9), pol = 1 - Math.abs(P - N) / Math.max(P + N, 1e-9);
    const val = 100 * Math.min(1, 0.55 * negShare * (P + N) * 3 + 0.25 * pol * (P + N) * 2 + 0.2 * Math.sqrt(P + N));
    path.push(val);
  }
  // kalibrasi agar titik awal kontinu dengan IKP saat ini
  const k = ikpNow / Math.max(path[0], 1e-6);
  return path.map((v) => Math.max(0, Math.min(100, v * k)));
}

// ---------- Skenario return bulanan bergantung IKP ----------
export function scenarios(ikp: number, n = 240, seed = 7, assets: Asset[] = ASSETS) {
  const r = mulberry32(seed);
  const idx = assets.map((a) => ASSETS.findIndex((b) => b.id === a.id));
  const C = idx.map((i) => idx.map((j) => CORR[i][j]));
  const L = cholesky(C);
  const u = ikp / 100;
  const pStress = 0.06 + 0.22 * u; // peluang rezim tertekan naik bersama IKP
  const out: number[][] = [];
  for (let s = 0; s < n; s++) {
    const z = assets.map(() => gauss(r));
    const e = L.map((row) => row.reduce((acc, l, k) => acc + l * z[k], 0));
    const stress = r() < pStress;
    out.push(
      assets.map((a, i) => {
        const volMul = 1 + a.beta * (0.6 * u + (stress ? 1.2 : 0));
        const drift = a.mu / 12 - (stress ? a.beta * 0.035 : 0) + (stress && a.id === "usd" ? 0.02 : 0) + (stress && a.id === "emas" ? 0.01 : 0);
        return drift + (a.sigma / Math.sqrt(12)) * volMul * e[i];
      })
    );
  }
  return out;
}

// ---------- Optimisasi DRO-CVaR (persamaan 3.7, metrik Wasserstein-ℓ1 → norma dual ℓ∞) ----------
export interface OptInput {
  assets: Asset[];
  scen: number[][];
  alpha: number;
  eps: number;
  assetCap: number;
  equityCap: number;
  minReturn?: number; // tahunan
}
export interface OptResult { w: number[]; cvar: number; wcCvar: number; expRet: number; ok: boolean }

export function cvarOf(port: number[], alpha: number) {
  const losses = port.map((x) => -x).sort((a, b) => b - a);
  const k = Math.max(1, Math.round(alpha * losses.length));
  return losses.slice(0, k).reduce((a, b) => a + b, 0) / k;
}

export function optimize(inp: OptInput): OptResult {
  const { assets, scen, alpha, eps, assetCap, equityCap } = inp;
  const N = scen.length;
  const vars: Record<string, Record<string, number>> = {};
  const cons: Record<string, Record<string, number>> = { sum: { equal: 1 }, eq: { max: equityCap } };
  assets.forEach((a, i) => {
    const v: Record<string, number> = { obj: 0, sum: 1, [`cap${i}`]: 1, [`mx${i}`]: -1 };
    if (a.group === "saham") v.eq = 1;
    if (inp.minReturn !== undefined) v.ret = a.mu;
    scen.forEach((row, s) => (v[`c${s}`] = row[i]));
    vars[`w${i}`] = v;
    cons[`cap${i}`] = { max: assetCap };
    cons[`mx${i}`] = { min: 0 };
  });
  if (inp.minReturn !== undefined) cons.ret = { min: inp.minReturn };
  const tp: Record<string, number> = { obj: 1 }, tn: Record<string, number> = { obj: -1 };
  for (let s = 0; s < N; s++) {
    cons[`c${s}`] = { min: 0 };
    tp[`c${s}`] = 1; tn[`c${s}`] = -1;
    vars[`u${s}`] = { obj: 1 / (alpha * N), [`c${s}`]: 1 };
  }
  vars.tp = tp; vars.tn = tn;
  const m: Record<string, number> = { obj: eps / alpha };
  assets.forEach((_, i) => (m[`mx${i}`] = 1));
  vars.m = m;
  const res = solver.Solve({ optimize: "obj", opType: "min", constraints: cons, variables: vars });
  const ok = Boolean(res.feasible);
  let w = assets.map((_, i) => Number(res[`w${i}`] ?? 0));
  const sw = w.reduce((a, b) => a + b, 0);
  w = sw > 0 ? w.map((x) => x / sw) : assets.map(() => 1 / assets.length);
  const port = scen.map((row) => row.reduce((acc, x, i) => acc + x * w[i], 0));
  const cvar = cvarOf(port, alpha);
  const wcCvar = cvar + (eps / alpha) * Math.max(...w);
  const expRet = assets.reduce((acc, a, i) => acc + a.mu * w[i], 0);
  return { w, cvar, wcCvar, expRet, ok };
}

export function epsFromIkp(ikpHat: number, eps0 = 0.002, gamma = 2) {
  return eps0 * (1 + gamma * (ikpHat / 100));
}

// ---------- Proyeksi kekayaan (fan chart) ----------
export function projectWealth(w: number[], scen: number[][], months: number, initial: number, monthly: number, target: number, paths = 1500, seed = 11) {
  const r = mulberry32(seed);
  const port = scen.map((row) => row.reduce((acc, x, i) => acc + x * w[i], 0));
  const grid: number[][] = Array.from({ length: months + 1 }, () => []);
  let hit = 0;
  for (let p = 0; p < paths; p++) {
    let v = initial;
    grid[0].push(v);
    for (let t = 1; t <= months; t++) {
      v = v * (1 + port[Math.floor(r() * port.length)]) + monthly;
      grid[t].push(v);
    }
    if (v >= target) hit++;
  }
  const q = (arr: number[], p: number) => {
    const s = [...arr].sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.floor(p * s.length))];
  };
  return {
    bands: grid.map((col, t) => ({ t, p5: q(col, 0.05), p25: q(col, 0.25), p50: q(col, 0.5), p75: q(col, 0.75), p95: q(col, 0.95) })),
    probTarget: hit / paths,
  };
}
