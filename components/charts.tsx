"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";

/** Lebar kontainer agar teks grafik tidak mengecil di kolom sempit. */
export function useWidth(fallback = 900) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}
import type { IkpPoint } from "@/lib/model";
import { EASE, rupiahShort } from "./ui";

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "2-digit" });

/** Grafik IKP dengan penanda peristiwa dan proyeksi NSFD. */
export function IkpChart({ data, projection, height = 260, compact = false }: { data: IkpPoint[]; projection?: number[]; height?: number; compact?: boolean }) {
  const [ref, W] = useWidth();
  const H = height, padL = compact ? 8 : 36, padR = 12, padT = 18, padB = compact ? 8 : 28;
  const total = data.length + (projection?.length ?? 0);
  const x = (i: number) => padL + (i / (total - 1)) * (W - padL - padR);
  const y = (v: number) => padT + (1 - v / 100) * (H - padT - padB);
  const [hover, setHover] = useState<number | null>(null);

  const line = useMemo(() => data.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" "), [data, W, H]); // eslint-disable-line
  const area = `${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const proj = projection?.length
    ? [`M${x(data.length - 1)},${y(data[data.length - 1].value)}`, ...projection.map((v, k) => `L${x(data.length + k)},${y(v)}`)].join(" ")
    : "";
  const events = data.map((p, i) => ({ ...p, i })).filter((p) => p.event);

  return (
    <div ref={ref} className="relative w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="ikpFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#e8893a" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#e8893a" stopOpacity="0" />
          </linearGradient>
        </defs>
        {!compact &&
          [0, 25, 50, 75, 100].map((g) => (
            <g key={g}>
              <line x1={padL} x2={W - padR} y1={y(g)} y2={y(g)} stroke="#e9e8e4" strokeDasharray={g ? "3 5" : ""} />
              <text x={padL - 8} y={y(g) + 4} fontSize="11" textAnchor="end" fill="#a3a3a3">{g}</text>
            </g>
          ))}
        <motion.path d={area} fill="url(#ikpFill)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 0.4 }} />
        <motion.path
          d={line}
          fill="none"
          stroke="#c96f2d"
          strokeWidth={compact ? 2 : 1.8}
          initial={{ pathLength: 0 } as any}
          animate={{ pathLength: 1 } as any}
          transition={{ duration: 1.6, ease: EASE }}
        />
        {proj && (
          <motion.path d={proj} fill="none" stroke="#57803a" strokeWidth="2" strokeDasharray="5 5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4, duration: 0.6 }} />
        )}
        {!compact &&
          events.map((e, k) => (
            <motion.g key={e.date} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1 + k * 0.08, duration: 0.4, ease: EASE }} style={{ transformOrigin: `${x(e.i)}px ${y(e.value)}px` }}>
              <line x1={x(e.i)} x2={x(e.i)} y1={y(e.value)} y2={y(0)} stroke="#141414" strokeOpacity="0.12" />
              <circle cx={x(e.i)} cy={y(e.value)} r="5" fill="#fff" stroke="#141414" strokeWidth="1.5" />
              <circle cx={x(e.i)} cy={y(e.value)} r="2" fill="#141414" />
            </motion.g>
          ))}
        {!compact && (
          <>
            {x(data.length - 1) - padL > 90 && <text x={padL} y={H - 8} fontSize="11" fill="#a3a3a3">{fmtDate(data[0].date)}</text>}
            <text x={x(data.length - 1)} y={H - 8} fontSize="11" textAnchor="end" fill="#a3a3a3">{fmtDate(data[data.length - 1].date)}</text>
            {projection?.length ? <text x={W - padR} y={padT - 4} fontSize="11" textAnchor="end" fill="#57803a">proyeksi +{projection.length} hari ┄</text> : null}
          </>
        )}
        {!compact &&
          data.map((p, i) =>
            i % 3 === 0 ? <rect key={i} x={x(i) - 3} y={padT} width={6} height={H - padT - padB} fill="transparent" onMouseEnter={() => setHover(i)} /> : null
          )}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={padT} y2={y(0)} stroke="#141414" strokeOpacity="0.3" />}
      </svg>
      <AnimatePresence>
        {hover !== null && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute top-2 rounded-xl bg-ink px-3 py-2 text-xs text-white shadow-soft"
            style={{ left: `${Math.min(78, (x(hover) / W) * 100)}%` }}
          >
            <div className="opacity-70">{fmtDate(data[hover].date)}</div>
            <div className="text-sm font-medium">IKP {data[hover].value.toFixed(1)}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Batang alokasi horizontal dengan pembanding (bayangan). */
export function AllocationBars({ items }: { items: { label: string; color: string; w: number; base?: number; note?: string }[] }) {
  return (
    <div className="space-y-3">
      {items.map((it) => (
        <div key={it.label}>
          <div className="mb-1 flex items-baseline justify-between text-sm">
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: it.color }} />
              {it.label}
            </span>
            <span className="shrink-0 whitespace-nowrap tabular-nums text-ink-soft">
              {(it.w * 100).toFixed(1)}%
              {it.base !== undefined && (
                <span className={`ml-2 text-xs ${it.w - it.base >= 0 ? "text-leaf-600" : "text-amber-500"}`}>
                  {it.w - it.base >= 0 ? "▲" : "▼"} {Math.abs((it.w - it.base) * 100).toFixed(1)} pp
                </span>
              )}
            </span>
          </div>
          <div className="relative h-3 overflow-hidden rounded-full bg-paper-line/70">
            {it.base !== undefined && (
              <motion.div className="absolute inset-y-0 left-0 rounded-full bg-ink/10" animate={{ width: `${it.base * 100}%` }} transition={{ duration: 0.7, ease: EASE }} />
            )}
            <motion.div className="hatch absolute inset-y-0 left-0 rounded-full" style={{ background: it.color }} initial={{ width: 0 }} animate={{ width: `${it.w * 100}%` }} transition={{ duration: 0.8, ease: EASE }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Kipas proyeksi kekayaan. */
export function FanChart({ bands, target, height = 260 }: { bands: { t: number; p5: number; p25: number; p50: number; p75: number; p95: number }[]; target: number; height?: number }) {
  const [ref, W] = useWidth();
  const H = height, padL = 64, padR = 16, padT = 16, padB = 28;
  const maxV = Math.max(target * 1.08, ...bands.map((b) => b.p95));
  const minV = Math.min(...bands.map((b) => b.p5)) * 0.92;
  const x = (t: number) => padL + (t / (bands.length - 1)) * (W - padL - padR);
  const y = (v: number) => padT + (1 - (v - minV) / (maxV - minV)) * (H - padT - padB);
  const band = (lo: "p5" | "p25", hi: "p95" | "p75") =>
    bands.map((b, i) => `${i ? "L" : "M"}${x(b.t)},${y(b[hi])}`).join(" ") + " " + [...bands].reverse().map((b) => `L${x(b.t)},${y(b[lo])}`).join(" ") + " Z";
  const med = bands.map((b, i) => `${i ? "L" : "M"}${x(b.t)},${y(b.p50)}`).join(" ");
  const ticks = [minV, (minV + maxV) / 2, maxV];
  return (
    <div ref={ref} className="w-full">
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="#e9e8e4" strokeDasharray="3 5" />
          <text x={padL - 8} y={y(t) + 4} fontSize="11" textAnchor="end" fill="#a3a3a3">{rupiahShort(t)}</text>
        </g>
      ))}
      <motion.path key={"o" + bands.length} d={band("p5", "p95")} fill="#a9c98c" fillOpacity="0.28" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} />
      <motion.path key={"i" + bands.length} d={band("p25", "p75")} fill="#6c9a43" fillOpacity="0.32" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.15 }} />
      <motion.path d={med} fill="none" stroke="#3f5f2a" strokeWidth="2.2" initial={{ pathLength: 0 } as any} animate={{ pathLength: 1 } as any} transition={{ duration: 1, ease: EASE }} />
      <line x1={padL} x2={W - padR} y1={y(target)} y2={y(target)} stroke="#e8893a" strokeWidth="1.5" strokeDasharray="6 4" />
      <text x={W - padR} y={y(target) - 6} fontSize="11" textAnchor="end" fill="#c96f2d">Target {rupiahShort(target)}</text>
      <text x={padL} y={H - 8} fontSize="11" fill="#a3a3a3">Bulan 0</text>
      <text x={W - padR} y={H - 8} fontSize="11" textAnchor="end" fill="#a3a3a3">Bulan {bands.length - 1}</text>
    </svg>
    </div>
  );
}

/** Donat alokasi kecil. */
export function Donut({ parts, size = 120 }: { parts: { w: number; color: string }[]; size?: number }) {
  const r = 42, c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className="-rotate-90">
      <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,.4)" strokeWidth="12" />
      {parts.map((p, i) => {
        const len = p.w * c, off = acc;
        acc += len;
        return (
          <motion.circle
            key={i}
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke={p.color}
            strokeWidth="12"
            strokeDasharray={`${len} ${c - len}`}
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: -off }}
            transition={{ duration: 1, ease: EASE, delay: 0.1 * i }}
          />
        );
      })}
    </svg>
  );
}
