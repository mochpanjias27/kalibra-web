#!/usr/bin/env node
// Pengumpul data pasar untuk Laporan Pasar: IHSG, LQ45, USD/IDR, emas.
// Sumber utama Yahoo Finance (chart API publik), cadangan Stooq (CSV). Tanpa API key.
// Keluaran: data/market.json — riwayat harian ±2 tahun + data intrahari hari ini.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

const OUT = process.env.MARKET_OUT || "data/market.json";
const UA = "Mozilla/5.0 (compatible; kalibra-market/1.0; riset akademik Unpad)";

export const INSTRUMENTS = [
  { id: "ihsg", name: "IHSG", desc: "Indeks Harga Saham Gabungan", yahoo: "^JKSE", stooq: "^jci", unit: "poin", decimals: 2 },
  { id: "lq45", name: "LQ45", desc: "45 saham paling likuid di BEI", yahoo: "^JKLQ45", stooq: null, unit: "poin", decimals: 2 },
  { id: "usdidr", name: "USD/IDR", desc: "Kurs rupiah per dolar AS", yahoo: "IDR=X", stooq: "usdidr", unit: "Rp", decimals: 0, inverse: true },
  { id: "emas", name: "Emas", desc: "Harga emas dunia (US$/troy ons)", yahoo: "GC=F", stooq: "xauusd", unit: "US$", decimals: 1 },
];

const wib = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);

async function get(url, { json = false, fetchImpl = fetch, timeout = 20000 } = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetchImpl(url, { headers: { "user-agent": UA, accept: json ? "application/json" : "text/csv,*/*" }, signal: ctl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const txt = await r.text();
    if (!json) return txt;
    try { return JSON.parse(txt); } catch { throw new Error(`bukan JSON: ${txt.slice(0, 60)}`); }
  } finally { clearTimeout(t); }
}

export function parseYahoo(j) {
  const res = j?.chart?.result?.[0];
  if (!res) throw new Error(j?.chart?.error?.description || "respons Yahoo kosong");
  const ts = res.timestamp || [];
  const close = res.indicators?.quote?.[0]?.close || [];
  const points = ts.map((t, i) => [t * 1000, close[i]]).filter(([, c]) => typeof c === "number" && isFinite(c));
  return { meta: res.meta || {}, points };
}

async function yahoo(symbol, range, interval, fetchImpl) {
  const hosts = ["query1.finance.yahoo.com", "query2.finance.yahoo.com"];
  let last;
  for (const h of hosts) {
    try {
      return parseYahoo(await get(`https://${h}/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}&includePrePost=false`, { json: true, fetchImpl }));
    } catch (e) { last = e; }
  }
  throw last;
}

async function stooqDaily(symbol, fetchImpl) {
  const csv = await get(`https://stooq.com/q/d/l/?s=${encodeURIComponent(symbol)}&i=d`, { fetchImpl });
  const rows = csv.trim().split(/\r?\n/).slice(1).map((l) => l.split(","));
  const pts = rows.filter((r) => r.length >= 5 && /^\d{4}-\d\d-\d\d$/.test(r[0])).map((r) => [r[0], Number(r[4])]).filter(([, c]) => isFinite(c));
  if (!pts.length) throw new Error("CSV Stooq kosong");
  return pts.slice(-600);
}

export async function collect(inst, fetchImpl = fetch) {
  const notes = [];
  let daily = null, source = null, meta = {};
  try {
    const y = await yahoo(inst.yahoo, "2y", "1d", fetchImpl); // 2 tahun agar mencakup peristiwa di Tabel 1.1
    const byDay = new Map();
    for (const [ms, c] of y.points) byDay.set(wib(ms), c); // satu titik per tanggal (WIB)
    daily = [...byDay.entries()];
    meta = y.meta; source = "Yahoo Finance";
  } catch (e) {
    notes.push(`Yahoo harian gagal (${e.message})`);
    if (inst.stooq) {
      try { daily = await stooqDaily(inst.stooq, fetchImpl); source = "Stooq"; }
      catch (e2) { notes.push(`Stooq gagal (${e2.message})`); }
    }
  }
  let intraday = [], intraMeta = {};
  try {
    const y = await yahoo(inst.yahoo, "1d", "5m", fetchImpl);
    intraday = y.points.map(([ms, c]) => [new Date(ms).toISOString(), c]);
    intraMeta = y.meta;
  } catch (e) { notes.push(`Yahoo intrahari gagal (${e.message})`); }

  if (!daily?.length && !intraday.length) return { ok: false, notes };
  // Catatan: chartPreviousClose pada rentang 2 tahun adalah penutupan sebelum awal rentang, bukan kemarin.
  // Penutupan kemarin diambil dari meta intrahari (rentang 1 hari) atau dari titik harian sebelumnya.
  const m = Object.keys(intraMeta).length ? intraMeta : meta;
  const last = m.regularMarketPrice ?? intraday.at(-1)?.[1] ?? daily.at(-1)[1];
  const prevDaily = daily && daily.length > 1 ? daily.at(-2)[1] : null;
  const prev = (Object.keys(intraMeta).length ? (intraMeta.chartPreviousClose ?? intraMeta.previousClose) : null) ?? prevDaily;
  const asOf = m.regularMarketTime ? new Date(m.regularMarketTime * 1000).toISOString() : intraday.at(-1)?.[0] ?? null;
  return {
    ok: true, notes,
    data: {
      name: inst.name, desc: inst.desc, unit: inst.unit, decimals: inst.decimals, inverse: !!inst.inverse,
      source, last, prevClose: prev, change: prev ? last - prev : null, changePct: prev ? (last / prev - 1) * 100 : null,
      asOf, currency: meta.currency ?? null, daily: (daily || []).slice(-600), intraday,
    },
  };
}

export async function run({ fetchImpl = fetch, now = new Date() } = {}) {
  let prev = {};
  try { prev = JSON.parse(await readFile(OUT, "utf8")); } catch { /* baru */ }
  const out = { updatedAt: now.toISOString(), instruments: {}, notes: [] };
  for (const inst of INSTRUMENTS) {
    const r = await collect(inst, fetchImpl);
    if (r.ok) out.instruments[inst.id] = r.data;
    else if (prev.instruments?.[inst.id]) { out.instruments[inst.id] = { ...prev.instruments[inst.id], stale: true }; }
    out.notes.push(...r.notes.map((n) => `${inst.name}: ${n}`));
  }
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(out) + "\n");
  const s = Object.entries(out.instruments).map(([k, v]) => `${v.name} ${v.last?.toFixed?.(v.decimals)} (${v.changePct?.toFixed?.(2)}%)`).join(" · ");
  console.log(`Pasar: ${s || "tidak ada data"}`);
  if (out.notes.length) console.log("Catatan:", out.notes.join("; "));
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  run().catch((e) => { console.error(e); process.exit(1); });
}
