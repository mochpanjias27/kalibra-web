"use client";
import { useEffect, useMemo, useState } from "react";
import { EVENTS } from "./data";
import { useEvents } from "./useEvents";
import { buildIkp, type IkpPoint } from "./model";

export interface IkpMeta {
  updatedAt?: string;
  latest?: number;
  articlesToday?: number;
  method?: string;
  sources?: Record<string, number>;
  liveDays?: number;
  proxyDays?: number;
  ruleOverridesToday?: number;
  foreignToday?: number;
  ceremonialSkipped?: Record<string, number>;
  relative?: { pNeg: number; baselineMean: number; baselineSd: number; zNeg: number; zVol: number; baselineDays: number; priorWeight: number } | null;
}
export type Label = "negative" | "neutral" | "positive";
export interface Counts { pos: number; neu: number; neg: number }
export interface LiveDay extends Counts { date: string; value: number; source: string; n?: number; bySource?: Record<string, Counts> }
export interface LiveItem { id: string; date: string; headline: string; url: string; source: string; via: string; published: string | null; collected: string; label: Label; score: number | null; rule?: string | null; modelLabel?: Label | null; scope?: "dalam" | "luar" }
export interface LiveRaw { days: LiveDay[]; items: LiveItem[]; terms: Record<Label, [string, number][]> | null }
export type IkpState =
  | { status: "loading" | "fallback"; series: IkpPoint[]; meta: null; raw: null }
  | { status: "live"; series: IkpPoint[]; meta: IkpMeta; raw: LiveRaw };

/** IKP terkini dari /api/ikp; bila belum tersedia, memakai seri ilustratif. */
export function useLiveIkp(): IkpState {
  const synthetic = useMemo(() => buildIkp(), []);
  const [state, setState] = useState<IkpState>({ status: "loading", series: synthetic, meta: null, raw: null });
  useEffect(() => {
    let alive = true;
    const ev = new Map(EVENTS.map((e) => [e.date, e.title]));
    fetch("/api/ikp")
      .then((r) => r.json())
      .then((j) => {
        if (!alive) return;
        if (j?.ok && j.days.length >= 1) {
          let series: IkpPoint[] = j.days.map((d: { date: string; value: number }) => ({ date: d.date, value: d.value, event: ev.get(d.date) }));
          if (series.length === 1) series = [{ ...series[0], event: undefined }, series[0]]; // satu hari: tampil sebagai titik datar
          setState({ status: "live", series, meta: j.meta, raw: { days: j.days, items: j.items ?? [], terms: j.terms ?? null } });
        } else setState({ status: "fallback", series: synthetic, meta: null, raw: null });
      })
      .catch(() => alive && setState({ status: "fallback", series: synthetic, meta: null, raw: null }));
    return () => { alive = false; };
  }, [synthetic]);
  // Penanda peristiwa mengikuti daftar terbaru (data/events.json).
  const events = useEvents();
  return useMemo(() => {
    if (state.status !== "live") return state;
    const ev = new Map(events.map((e) => [e.date, e.title]));
    const n = state.series.length;
    return { ...state, series: state.series.map((p, i) => ({ ...p, event: n === 2 && i === 0 && state.series[0].date === state.series[1].date ? undefined : ev.get(p.date) })) };
  }, [state, events]);
}

export function fmtUpdated(iso?: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + " WIB";
}
