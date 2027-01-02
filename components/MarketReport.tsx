"use client";
import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { useEvents } from "@/lib/useEvents";
import { useLiveIkp, fmtUpdated } from "@/lib/useLiveIkp";
import { useWidth } from "./charts";
import { LiveBadge } from "./LiveBadge";
import { Counter, EASE, Reveal } from "./ui";

type Inst = {
  name: string; desc: string; unit: string; decimals: number; inverse?: boolean; source: string | null;
  last: number; prevClose: number | null; change: number | null; changePct: number | null; asOf: string | null;
  daily: [string, number][]; intraday: [string, number][]; stale?: boolean; live?: boolean;
};
type Market = { ok: boolean; updatedAt?: string; instruments?: Record<string, Inst> };

const ORDER = ["ihsg", "lq45", "usdidr", "emas"];
const COLORS: Record<string, string> = { ihsg: "#3f5f2a", lq45: "#6c9a43", usdidr: "#b98d7e", emas: "#c9a227" };
const IKP_COLOR = "#e8893a";
const RANGES = [{ k: "1B", n: 22 }, { k: "3B", n: 66 }, { k: "6B", n: 130 }, { k: "1T", n: 260 }, { k: "2T", n: 520 }];

const fmtNum = (v: number, d = 2) => v.toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtDay = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "2-digit" });
const fmtPct = (v: number | null | undefined, d = 2) => (v === null || v === undefined || !isFinite(v) ? "–" : `${v >= 0 ? "+" : ""}${fmtNum(v, d)}%`);
/** Warna perubahan: untuk USD/IDR, naik berarti rupiah melemah (merah). */
const toneOf = (pct: number | null | undefined, inverse?: boolean) => {
  if (pct === null || pct === undefined || Math.abs(pct) < 0.005) return "text-ink-mute";
  const good = inverse ? pct < 0 : pct > 0;
  return good ? "text-leaf-700" : "text-amber-500";
};

function useMarket() {
  const [m, setM] = useState<Market | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => fetch(`/api/market?t=${Math.floor(Date.now() / 60000)}`, { cache: "no-store" }).then((r) => r.json()).then((j) => alive && setM(j)).catch(() => alive && setM({ ok: false }));
    load();
    const t = setInterval(load, 5 * 60 * 1000); // segarkan tiap 5 menit selama halaman terbuka
    return () => { alive = false; clearInterval(t); };
  }, []);
  return m;
}

function Spark({ pts, color }: { pts: number[]; color: string }) {
  if (pts.length < 2) return <div className="h-10" />;
  const W = 160, H = 40, lo = Math.min(...pts), hi = Math.max(...pts), span = hi - lo || 1;
  const d = pts.map((v, i) => `${i ? "L" : "M"}${((i / (pts.length - 1)) * W).toFixed(1)},${(H - 3 - ((v - lo) / span) * (H - 6)).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-10 w-full" preserveAspectRatio="none">
      <motion.path d={d} fill="none" stroke={color} strokeWidth="1.8" initial={{ pathLength: 0 } as never} animate={{ pathLength: 1 } as never} transition={{ duration: 1.1, ease: EASE }} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Card({ title, sub, right, children, delay = 0 }: { title: string; sub?: string; right?: React.ReactNode; children: React.ReactNode; delay?: number }) {
  return (
    <Reveal delay={delay} className="rounded-4xl bg-white p-6 ring-1 ring-paper-line">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-medium tracking-tight">{title}</h2>
          {sub && <p className="mt-1 max-w-2xl text-sm text-ink-mute">{sub}</p>}
        </div>
        {right}
      </div>
      <div className="mt-5">{children}</div>
    </Reveal>
  );
}

function Seg<T extends string>({ value, options, onChange, id }: { value: T; options: { k: T; label: string }[]; onChange: (v: T) => void; id: string }) {
  return (
    <div className="flex gap-1 rounded-2xl bg-paper p-1 ring-1 ring-paper-line">
      {options.map((o) => (
        <button key={o.k} onClick={() => onChange(o.k)} className={`relative rounded-xl px-3 py-1.5 text-[13px] ${value === o.k ? "text-white" : "text-ink-soft"}`}>
          {value === o.k && <motion.span layoutId={id} className="absolute inset-0 rounded-xl bg-ink" transition={{ duration: 0.35, ease: EASE }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Grafik dua sumbu: harga instrumen (kiri) dan IKP atau garis kedua (kanan). */
function DualChart({ dates, left, right, leftColor, rightColor, leftFmt, rightFmt, rightDomain, events, height = 300 }: {
  dates: string[]; left: (number | null)[]; right: (number | null)[]; leftColor: string; rightColor: string;
  leftFmt: (v: number) => string; rightFmt: (v: number) => string; rightDomain?: [number, number];
  events?: { date: string; title: string }[]; height?: number;
}) {
  const [ref, W] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const H = height, padL = 56, padR = 44, padT = 14, padB = 26;
  const n = dates.length;
  const lv = left.filter((v): v is number => v !== null), rv = right.filter((v): v is number => v !== null);
  if (n < 2 || !lv.length) return <div ref={ref} className="grid h-[200px] place-items-center text-sm text-ink-faint">Data belum cukup.</div>;
  const lLo = Math.min(...lv), lHi = Math.max(...lv), lPad = (lHi - lLo) * 0.08 || 1;
  const [rLo, rHi] = rightDomain ?? (rv.length ? [Math.min(...rv), Math.max(...rv)] : [0, 1]);
  const x = (i: number) => padL + (i / (n - 1)) * (W - padL - padR);
  const yl = (v: number) => padT + (1 - (v - (lLo - lPad)) / (lHi - lLo + 2 * lPad)) * (H - padT - padB);
  const yr = (v: number) => padT + (1 - (v - rLo) / (rHi - rLo || 1)) * (H - padT - padB);
  const path = (arr: (number | null)[], y: (v: number) => number) => {
    let d = "", pen = false;
    arr.forEach((v, i) => { if (v === null) { pen = false; return; } d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)} `; pen = true; });
    return d;
  };
  const idx = new Map(dates.map((d, i) => [d, i]));
  const ev = (events ?? []).map((e) => ({ ...e, i: idx.get(e.date) ?? dates.findIndex((d) => d >= e.date) })).filter((e) => e.i >= 0);
  const lTicks = [lLo, (lLo + lHi) / 2, lHi];
  const rTicks = rightDomain ? [rLo, (rLo + rHi) / 2, rHi] : rv.length ? [rLo, (rLo + rHi) / 2, rHi] : [];
  return (
    <div ref={ref} className="relative w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => { const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; setHover(Math.max(0, Math.min(n - 1, Math.round(((px - padL) / (W - padL - padR)) * (n - 1))))); }}>
        {lTicks.map((t, k) => (
          <g key={`l${k}`}>
            <line x1={padL} x2={W - padR} y1={yl(t)} y2={yl(t)} stroke="#e9e8e4" strokeDasharray="3 5" />
            <text x={padL - 8} y={yl(t) + 4} fontSize="11" textAnchor="end" fill={leftColor}>{leftFmt(t)}</text>
          </g>
        ))}
        {rTicks.map((t, k) => <text key={`r${k}`} x={W - padR + 8} y={yr(t) + 4} fontSize="11" fill={rightColor}>{rightFmt(t)}</text>)}
        {ev.map((e) => <line key={e.date} x1={x(e.i)} x2={x(e.i)} y1={padT} y2={H - padB} stroke="#141414" strokeOpacity="0.18" strokeDasharray="2 3" />)}
        <motion.path key={`r-${n}-${rv.length}`} d={path(right, yr)} fill="none" stroke={rightColor} strokeWidth="1.8" strokeOpacity="0.9" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.3 }} />
        <motion.path key={`l-${n}`} d={path(left, yl)} fill="none" stroke={leftColor} strokeWidth="2" initial={{ pathLength: 0 } as never} animate={{ pathLength: 1 } as never} transition={{ duration: 1.2, ease: EASE }} />
        {ev.map((e) => (
          <g key={`d${e.date}`}>
            <circle cx={x(e.i)} cy={padT + 4} r="4.5" fill="#fff" stroke="#141414" strokeWidth="1.3" />
          </g>
        ))}
        <text x={padL} y={H - 6} fontSize="11" fill="#a3a3a3">{fmtDay(dates[0])}</text>
        <text x={W - padR} y={H - 6} fontSize="11" textAnchor="end" fill="#a3a3a3">{fmtDay(dates[n - 1])}</text>
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={padT} y2={H - padB} stroke="#141414" strokeOpacity="0.35" />}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-2 z-10 rounded-xl bg-ink px-3 py-2 text-[11px] leading-relaxed text-white shadow-soft" style={{ left: `min(max(${(x(hover) / W) * 100}% - 90px, 0px), calc(100% - 200px))` }}>
          <div className="text-white/60">{fmtDay(dates[hover])}</div>
          {left[hover] !== null && <div><span style={{ color: "#cfe3bd" }}>●</span> {leftFmt(left[hover] as number)}</div>}
          {right[hover] !== null && <div><span style={{ color: rightColor }}>●</span> {rightFmt(right[hover] as number)}</div>}
          {ev.filter((e) => e.i === hover).map((e) => <div key={e.date} className="mt-1 max-w-[220px] text-white/80">{e.title}</div>)}
        </div>
      )}
    </div>
  );
}

function pearson(a: number[], b: number[]) {
  const n = a.length; if (n < 3) return null;
  const ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
  return saa && sbb ? sab / Math.sqrt(saa * sbb) : null;
}

export default function MarketReport() {
  const market = useMarket();
  const EVENTS = useEvents();
  const live = useLiveIkp();
  const [inst, setInst] = useState("ihsg");
  const [range, setRange] = useState("3B");

  const I = market?.instruments ?? {};
  const ihsg = I.ihsg, usd = I.usdidr;

  // IKP harian (hanya data nyata: live + proksi GDELT, bukan seri ilustratif).
  const ikpMap = useMemo(() => {
    const m = new Map<string, { value: number; source: string; neg: number; n: number }>();
    if (live.status === "live") for (const d of live.raw.days) m.set(d.date, { value: d.value, source: d.source, neg: d.neg ?? 0, n: (d.pos ?? 0) + (d.neu ?? 0) + (d.neg ?? 0) });
    return m;
  }, [live]);

  const sel = I[inst];
  const nDays = RANGES.find((r) => r.k === range)!.n;
  const chart = useMemo(() => {
    if (!sel?.daily?.length) return null;
    const rows = sel.daily.slice(-nDays);
    const dates = rows.map((r) => r[0]);
    return { dates, left: rows.map((r) => r[1]), right: dates.map((d) => ikpMap.get(d)?.value ?? null) };
  }, [sel, nDays, ikpMap]);

  const vol = useMemo(() => {
    if (!ihsg?.daily || ihsg.daily.length < 25) return null;
    const d = ihsg.daily;
    const ret = d.map((r, i) => (i ? Math.log(r[1] / d[i - 1][1]) : 0));
    const out: (number | null)[] = d.map((_, i) => {
      if (i < 20) return null;
      const w = ret.slice(i - 19, i + 1), m = w.reduce((a, b) => a + b, 0) / 20;
      return Math.sqrt(w.reduce((a, b) => a + (b - m) ** 2, 0) / 19) * Math.sqrt(252) * 100;
    });
    const rows = d.map((r, i) => [r[0], out[i]] as const).slice(-nDays);
    return { dates: rows.map((r) => r[0]), left: rows.map((r) => r[1]), right: rows.map((r) => ikpMap.get(r[0])?.value ?? null) };
  }, [ihsg, nDays, ikpMap]);

  const corr = useMemo(() => {
    if (!ihsg?.daily) return null;
    const a: number[] = [], b: number[] = [];
    ihsg.daily.forEach((r, i) => {
      const k = ikpMap.get(r[0]);
      if (i && k && k.source === "live") { a.push(k.value); b.push(Math.abs(Math.log(r[1] / ihsg.daily[i - 1][1])) * 100); }
    });
    return { n: a.length, r: a.length >= 10 ? pearson(a, b) : null };
  }, [ihsg, ikpMap]);

  const reactions = useMemo(() => {
    const chg = (s: Inst | undefined, date: string) => {
      if (!s?.daily) return null;
      const i = s.daily.findIndex((r) => r[0] >= date);
      if (i <= 0) return null;
      return { day: s.daily[i][0], pct: (s.daily[i][1] / s.daily[i - 1][1] - 1) * 100 };
    };
    return EVENTS.map((e) => ({ e, ihsg: chg(ihsg, e.date), usd: chg(usd, e.date) })).reverse();
  }, [ihsg, usd, EVENTS]);

  const table = useMemo(() => {
    if (!ihsg?.daily) return [];
    const usdMap = new Map(usd?.daily ?? []);
    const d = ihsg.daily;
    return d.map((r, i) => {
      const u = usdMap.get(r[0]); const uPrevDate = i ? d[i - 1][0] : null; const uPrev = uPrevDate ? usdMap.get(uPrevDate) : undefined;
      return { date: r[0], ihsg: r[1], ihsgPct: i ? (r[1] / d[i - 1][1] - 1) * 100 : null, usd: u ?? null, usdPct: u && uPrev ? (u / uPrev - 1) * 100 : null, ikp: ikpMap.get(r[0]) };
    }).slice(-15).reverse();
  }, [ihsg, usd, ikpMap]);

  const ikpReady = live.status === "live";
  const liveCount = [...ikpMap.values()].filter((v) => v.source === "live").length;

  return (
    <section className="mx-auto max-w-[1240px] px-5 pb-20 pt-8 md:px-8">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="mb-8 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-end">
        <div>
          <p className="mb-2 text-[13px] font-medium uppercase tracking-[0.14em] text-leaf-600">Laporan pasar</p>
          <h1 className="text-[36px] leading-[1.08] tracking-[-0.02em] md:text-[48px]">Bagaimana pasar bergerak saat politik bergejolak</h1>
        </div>
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {market?.ok && (
              <span className="inline-flex items-center gap-2 rounded-full bg-leaf-50 px-3 py-1 text-xs text-leaf-700 ring-1 ring-leaf-500/30">
                <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-leaf-500 opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-leaf-500" /></span>
                Pasar · {ihsg?.asOf ? fmtUpdated(ihsg.asOf) : fmtUpdated(market.updatedAt)}
              </span>
            )}
            <LiveBadge state={live} />
          </div>
          <p className="text-[15px] leading-relaxed text-ink-mute">
            Harga IHSG, LQ45, rupiah, dan emas ditampilkan berdampingan dengan Indeks Ketidaktentuan Politik, supaya reaksi pasar dan nada pemberitaan bisa dibandingkan langsung.
          </p>
        </div>
      </motion.div>

      {!market && <div className="rounded-4xl bg-white p-10 text-center text-ink-mute ring-1 ring-paper-line">Memuat data pasar…</div>}
      {market && !market.ok && <div className="rounded-4xl bg-white p-10 text-center text-ink-mute ring-1 ring-paper-line">Data pasar belum tersedia. Pengumpul data berjalan tiap 30 menit.</div>}

      {market?.ok && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {ORDER.filter((k) => I[k]).map((k, i) => {
              const s = I[k];
              const pts = (s.intraday?.length > 5 ? s.intraday : s.daily.slice(-30)).map((p) => p[1]);
              return (
                <motion.button key={k} onClick={() => setInst(k)} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.07 * i }}
                  className={`rounded-3xl bg-white p-5 text-left ring-1 transition ${inst === k ? "ring-ink" : "ring-paper-line hover:ring-ink-faint"}`}>
                  <div className="flex items-center justify-between text-xs text-ink-mute"><span>{s.name}</span>{s.stale && <span className="text-amber-500">tertunda</span>}</div>
                  <Counter value={s.last} format={(v) => `${s.unit === "Rp" ? "Rp" : s.unit === "US$" ? "US$" : ""}${fmtNum(v, s.decimals)}`} className="mt-2 block text-[24px] font-medium tracking-tight tabular-nums" />
                  <div className={`text-sm tabular-nums ${toneOf(s.changePct, s.inverse)}`}>{fmtPct(s.changePct)} <span className="text-xs text-ink-faint">hari ini</span></div>
                  <div className="mt-2"><Spark pts={pts} color={COLORS[k]} /></div>
                  <div className="text-[11px] text-ink-faint">{s.desc}{k === "usdidr" ? " · naik = rupiah melemah" : ""}</div>
                </motion.button>
              );
            })}
          </div>

          <Card
            title={`${sel?.name ?? ""} dan IKP`}
            sub={ikpReady ? `Garis hijau: ${sel?.name} (sumbu kiri). Garis oranye: IKP (sumbu kanan, 50 = normal). Titik di atas grafik menandai peristiwa politik di Tabel 1.1; arahkan kursor untuk detail.` : "IKP live belum tersedia; grafik hanya menampilkan harga."}
            right={<div className="flex flex-wrap gap-2"><Seg id="instSeg" value={inst} onChange={setInst} options={ORDER.filter((k) => I[k]).map((k) => ({ k, label: I[k].name }))} /><Seg id="rangeSeg" value={range} onChange={setRange} options={RANGES.map((r) => ({ k: r.k, label: r.k }))} /></div>}
          >
            {chart && sel && (
              <DualChart dates={chart.dates} left={chart.left} right={chart.right} leftColor={COLORS[inst]} rightColor={IKP_COLOR}
                leftFmt={(v) => fmtNum(v, inst === "usdidr" ? 0 : sel.decimals > 1 ? 0 : sel.decimals)} rightFmt={(v) => v.toFixed(0)} rightDomain={[0, 100]}
                events={EVENTS.map((e) => ({ date: e.date, title: `${e.title} — ${e.reaction}` }))} />
            )}
            {ikpReady && liveCount < 10 && (
              <p className="mt-3 text-xs text-ink-faint">IKP live baru tersedia {liveCount} hari, jadi garis oranye masih pendek. Perbandingan akan makin bermakna seiring bertambahnya hari pengumpulan.</p>
            )}
          </Card>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card title="Volatilitas IHSG dan IKP" sub="Volatilitas 20 hari (disetahunkan) mengukur besarnya gejolak harga, sama seperti IKP mengukur besarnya ketidaktentuan politik, bukan arahnya." delay={0.05}>
              {vol && <DualChart dates={vol.dates} left={vol.left} right={vol.right} leftColor="#3f5f2a" rightColor={IKP_COLOR} leftFmt={(v) => `${v.toFixed(0)}%`} rightFmt={(v) => v.toFixed(0)} rightDomain={[0, 100]} height={240} />}
              <p className="mt-3 text-xs text-ink-mute">
                {corr?.r !== null && corr?.r !== undefined
                  ? <>Korelasi IKP dengan besarnya perubahan harian IHSG: <span className="font-medium text-ink">{corr.r.toFixed(2)}</span> ({corr.n} hari). Korelasi bukan bukti sebab-akibat.</>
                  : <>Korelasi IKP dengan gejolak IHSG akan dihitung setelah ada minimal 10 hari data live (sekarang {corr?.n ?? 0}).</>}
              </p>
            </Card>

            <Card title="Reaksi pasar pada peristiwa politik" sub="Perubahan penutupan pada hari peristiwa (atau hari bursa berikutnya) dibanding hari sebelumnya, dari data harga di atas." delay={0.1}>
              <div className="divide-y divide-paper-line">
                {reactions.map(({ e, ihsg: a, usd: b }) => (
                  <div key={e.date} className="grid grid-cols-[1fr_auto] gap-3 py-3">
                    <div className="min-w-0">
                      <div className="text-xs text-ink-faint">{fmtDay(e.date)}</div>
                      <div className="text-[14px] leading-snug">{e.title}</div>
                      <div className="mt-0.5 text-[11px] text-ink-faint">Pemberitaan: {e.reaction}</div>
                    </div>
                    <div className="text-right text-[13px] tabular-nums">
                      <div className={toneOf(a?.pct)}>IHSG {fmtPct(a?.pct)}</div>
                      <div className={toneOf(b?.pct, true)}>USD/IDR {fmtPct(b?.pct)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card title="Ringkasan harian: sentimen dan pasar" sub="15 hari bursa terakhir. IKP dan proporsi berita negatif diambil dari Laporan Sentimen pada tanggal yang sama.">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-paper-line text-left text-xs text-ink-mute">
                    <th className="py-2 font-normal">Tanggal</th>
                    <th className="py-2 text-right font-normal">IKP</th>
                    <th className="py-2 text-right font-normal">Berita negatif</th>
                    <th className="py-2 text-right font-normal">IHSG</th>
                    <th className="py-2 text-right font-normal">Δ IHSG</th>
                    <th className="py-2 text-right font-normal">USD/IDR</th>
                    <th className="py-2 text-right font-normal">Δ USD/IDR</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {table.map((r) => (
                    <tr key={r.date} className="border-b border-paper-line/70">
                      <td className="py-2">{fmtDay(r.date)}</td>
                      <td className="py-2 text-right">{r.ikp ? <span title={r.ikp.source === "live" ? "IKP live" : "proksi GDELT"}>{r.ikp.value.toFixed(1)}{r.ikp.source !== "live" ? "*" : ""}</span> : <span className="text-ink-faint">–</span>}</td>
                      <td className="py-2 text-right">{r.ikp && r.ikp.n ? `${Math.round((r.ikp.neg / r.ikp.n) * 100)}%` : <span className="text-ink-faint">–</span>}</td>
                      <td className="py-2 text-right">{fmtNum(r.ihsg, 2)}</td>
                      <td className={`py-2 text-right ${toneOf(r.ihsgPct)}`}>{fmtPct(r.ihsgPct)}</td>
                      <td className="py-2 text-right">{r.usd ? fmtNum(r.usd, 0) : "–"}</td>
                      <td className={`py-2 text-right ${toneOf(r.usdPct, true)}`}>{fmtPct(r.usdPct)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[11px] text-ink-faint">* proksi dari tone berita GDELT. Tanda “–” berarti IKP belum dikumpulkan pada tanggal itu.</p>
          </Card>

          <div className="rounded-3xl bg-paper p-5 text-xs leading-relaxed text-ink-mute ring-1 ring-paper-line">
            <span className="font-medium text-ink-soft">Catatan. </span>
            Data pasar dari {Array.from(new Set(Object.values(I).map((s) => s.source).filter(Boolean))).join(" dan ") || "Yahoo Finance"}; harga bursa umumnya tertunda ±15 menit dan halaman ini menyegarkan diri tiap 5 menit.
            Untuk USD/IDR, angka naik berarti rupiah melemah. Hubungan antara IKP dan pasar ditampilkan untuk perbandingan, bukan bukti sebab-akibat, dan bukan rekomendasi jual atau beli.
            Pembaruan data harian terakhir: {fmtUpdated(market.updatedAt)}.
          </div>
        </div>
      )}
    </section>
  );
}
