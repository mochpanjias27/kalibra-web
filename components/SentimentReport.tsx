"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { useLiveIkp, fmtUpdated, type Counts, type Label, type LiveItem } from "@/lib/useLiveIkp";
import { LiveBadge } from "./LiveBadge";
import { Counter, EASE, Reveal } from "./ui";

const COLOR: Record<Label, string> = { negative: "#e8893a", neutral: "#cfcdc6", positive: "#6c9a43" };
const NAME: Record<Label, string> = { negative: "Negatif", neutral: "Netral", positive: "Positif" };
const KEY: Record<Label, keyof Counts> = { negative: "neg", neutral: "neu", positive: "pos" };
const LABELS: Label[] = ["negative", "neutral", "positive"];

const fmtTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
const fmtDay = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short" });
const share = (c: Counts) => { const n = c.pos + c.neu + c.neg || 1; return { neg: c.neg / n, neu: c.neu / n, pos: c.pos / n, n: c.pos + c.neu + c.neg }; };

function Card({ title, sub, children, className = "", delay = 0 }: { title: string; sub?: string; children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <Reveal delay={delay} className={`rounded-4xl bg-white p-6 ring-1 ring-paper-line ${className}`}>
      <h2 className="text-xl font-medium tracking-tight">{title}</h2>
      {sub && <p className="mt-1 text-sm text-ink-mute">{sub}</p>}
      <div className="mt-5">{children}</div>
    </Reveal>
  );
}

function StackBar({ c, height = 12, delay = 0 }: { c: Counts; height?: number; delay?: number }) {
  const s = share(c);
  return (
    <div className="flex w-full overflow-hidden rounded-full bg-paper" style={{ height }}>
      {LABELS.map((l, i) => (
        <motion.div key={l} initial={{ width: 0 }} animate={{ width: `${s[KEY[l]] * 100}%` }} transition={{ duration: 0.9, ease: EASE, delay: delay + i * 0.08 }} style={{ background: COLOR[l] }} className={l === "negative" ? "hatch" : ""} />
      ))}
    </div>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-4 text-xs text-ink-mute">
      {LABELS.map((l) => (
        <span key={l} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: COLOR[l] }} />{NAME[l]}</span>
      ))}
    </div>
  );
}

function Pill({ label, score, rule }: { label: Label; score: number | null; rule?: string | null }) {
  const cls = label === "negative" ? "bg-amber-50 text-amber-500 ring-amber-400/30" : label === "positive" ? "bg-leaf-50 text-leaf-700 ring-leaf-500/30" : "bg-paper text-ink-mute ring-paper-line";
  return (
    <span title={rule ? `Model memberi label netral; dikoreksi leksikon politik karena memuat: ${rule}` : score !== null ? "Keyakinan model" : undefined}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ${cls}`}>
      {NAME[label]}
      {rule ? <span className="font-normal opacity-70">· aturan</span> : score !== null && <span className="font-normal opacity-70">{Math.round(score * 100)}%</span>}
    </span>
  );
}

export default function SentimentReport() {
  const live = useLiveIkp();
  const [filter, setFilter] = useState<Label | "all">("all");
  const [src, setSrc] = useState("semua");
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(30);

  const raw = live.raw;
  const liveDays = useMemo(() => (raw?.days ?? []).filter((d) => d.source === "live" && (d.n ?? 0) > 0), [raw]);
  const today = liveDays[liveDays.length - 1];
  const items = raw?.items ?? [];
  const todayItems = useMemo(() => (today ? items.filter((i) => i.date === today.date) : []), [items, today]);

  // Komposisi hari ini dihitung dari hari terakhir (lebih lengkap dari daftar judul yang dibatasi).
  const tc: Counts = today ? { pos: today.pos, neu: today.neu, neg: today.neg } : { pos: 0, neu: 0, neg: 0 };
  const ts = share(tc);
  const bySource = useMemo(() => {
    const m = today?.bySource ?? {};
    return Object.entries(m).map(([s, c]) => ({ s, c, n: c.pos + c.neu + c.neg })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  }, [today]);
  const sources = useMemo(() => ["semua", ...Array.from(new Set(items.map((i) => i.source))).sort()], [items]);

  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();
    return items.filter((i: LiveItem) => (filter === "all" || i.label === filter) && (src === "semua" || i.source === src) && (!qq || i.headline.toLowerCase().includes(qq)));
  }, [items, filter, src, q]);
  const counts = useMemo(() => {
    const c = { all: 0, negative: 0, neutral: 0, positive: 0 } as Record<Label | "all", number>;
    for (const i of items) if (src === "semua" || i.source === src) { c.all++; c[i.label]++; }
    return c;
  }, [items, src]);

  const usesModel = live.status === "live" && /^(hf|lokal):/.test(live.meta.method ?? "");

  return (
    <section className="mx-auto max-w-[1240px] px-5 pb-20 pt-8 md:px-8">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="mb-8 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-end">
        <div>
          <p className="mb-2 text-[13px] font-medium uppercase tracking-[0.14em] text-leaf-600">Laporan sentimen</p>
          <h1 className="text-[36px] leading-[1.08] tracking-[-0.02em] md:text-[48px]">Apa yang sedang diberitakan, dan bagaimana nadanya</h1>
        </div>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <LiveBadge state={live} />
            <a href="/pasar" className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs ring-1 ring-paper-line transition hover:bg-white">Bandingkan dengan pasar →</a>
          </div>
          <p className="text-[15px] leading-relaxed text-ink-mute">
            Judul berita politik dan kebijakan dari media nasional dikumpulkan tiap 30 menit, lalu diberi label sentimen secara otomatis.
            Inilah bahan mentah Indeks Ketidaktentuan Politik (IKP).
          </p>
        </div>
      </motion.div>

      {live.status === "loading" && <div className="rounded-4xl bg-white p-10 text-center text-ink-mute ring-1 ring-paper-line">Memuat laporan…</div>}
      {live.status === "fallback" && (
        <div className="rounded-4xl bg-white p-10 text-center text-ink-mute ring-1 ring-paper-line">Pengumpul data live belum aktif, jadi laporan belum tersedia.</div>
      )}

      {live.status === "live" && (
        <div className="space-y-6">
          {/* KPI */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { l: "IKP terkini", v: live.meta.latest ?? 0, f: (v: number) => v.toFixed(1), sub: (live.meta.latest ?? 50) >= 60 ? "di atas normal (50)" : (live.meta.latest ?? 50) < 40 ? "di bawah normal (50)" : "sekitar normal (50)", tone: "text-ink" },
              { l: "Berita hari ini", v: ts.n, f: (v: number) => Math.round(v).toString(), sub: today ? fmtDay(today.date) : "", tone: "text-ink" },
              { l: "Bernada negatif", v: ts.neg, f: (v: number) => `${Math.round(v * 100)}%`, sub: `${tc.neg} berita`, tone: "text-amber-500" },
              { l: "Bernada positif", v: ts.pos, f: (v: number) => `${Math.round(v * 100)}%`, sub: `${tc.pos} berita`, tone: "text-leaf-700" },
            ].map((k, i) => (
              <motion.div key={k.l} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.08 * i }} className="rounded-3xl bg-white p-5 ring-1 ring-paper-line">
                <div className="text-xs text-ink-mute">{k.l}</div>
                <Counter value={k.v} format={k.f} className={`mt-2 block text-[28px] font-medium tracking-tight tabular-nums ${k.tone}`} />
                <div className="mt-1 text-xs text-ink-faint">{k.sub}</div>
              </motion.div>
            ))}
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.1fr_1fr]">
            <Card title="Komposisi sentimen hari ini" sub="Proporsi judul berita menurut label sentimen, total dan per sumber.">
              <StackBar c={tc} height={18} />
              <div className="mt-3 flex items-center justify-between"><Legend /><span className="text-xs tabular-nums text-ink-faint">{ts.n} berita</span></div>
              <div className="mt-6 space-y-3">
                {bySource.map((b, i) => (
                  <div key={b.s} className="grid grid-cols-[130px_1fr_40px] items-center gap-3 text-sm">
                    <span className="truncate text-ink-soft">{b.s}</span>
                    <StackBar c={b.c} height={10} delay={0.1 + i * 0.05} />
                    <span className="text-right text-xs tabular-nums text-ink-faint">{b.n}</span>
                  </div>
                ))}
                {!bySource.length && <p className="text-sm text-ink-faint">Rincian per sumber muncul setelah pengumpulan berikutnya.</p>}
              </div>
            </Card>

            <Card title="Isu yang paling sering muncul" sub="Kata dan frasa terbanyak di judul berita 48 jam terakhir, dikelompokkan menurut sentimen." delay={0.08}>
              <div className="space-y-5">
                {LABELS.map((l) => {
                  const terms = raw?.terms?.[l] ?? [];
                  const max = terms[0]?.[1] ?? 1;
                  return (
                    <div key={l}>
                      <div className="mb-2 flex items-center gap-2 text-sm font-medium"><span className="h-2.5 w-2.5 rounded-full" style={{ background: COLOR[l] }} />{NAME[l]}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {terms.length ? terms.map(([w, c], i) => (
                          <motion.span key={w} initial={{ opacity: 0, scale: 0.9 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.03, duration: 0.3 }}
                            className="rounded-full px-2.5 py-1 text-[12px] ring-1 ring-paper-line" style={{ background: `color-mix(in srgb, ${COLOR[l]} ${Math.round(12 + 30 * (c / max))}%, white)` }}>
                            {w} <span className="text-ink-faint">{c}</span>
                          </motion.span>
                        )) : <span className="text-xs text-ink-faint">Belum cukup data.</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          {liveDays.length > 1 && (
            <Card title="Tren harian" sub="Komposisi sentimen dan volume berita per hari sejak pengumpulan live dimulai.">
              <div className="flex h-[180px] items-end gap-1.5">
                {liveDays.slice(-45).map((d, i) => {
                  const maxN = Math.max(...liveDays.slice(-45).map((x) => x.n ?? 0), 1);
                  const s = share(d);
                  return (
                    <div key={d.date} className="group relative flex h-full flex-1 flex-col justify-end">
                      <motion.div initial={{ height: 0 }} whileInView={{ height: `${((d.n ?? 0) / maxN) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.7, ease: EASE, delay: i * 0.02 }} className="flex w-full flex-col overflow-hidden rounded-md">
                        <div style={{ flex: s.neg, background: COLOR.negative }} />
                        <div style={{ flex: s.neu, background: COLOR.neutral }} />
                        <div style={{ flex: s.pos, background: COLOR.positive }} />
                      </motion.div>
                      <div className="pointer-events-none absolute -top-14 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-xl bg-ink px-2.5 py-1.5 text-[11px] text-white group-hover:block">
                        {fmtDay(d.date)} · {d.n} berita · IKP {d.value.toFixed(1)}<br />neg {Math.round(s.neg * 100)}% · pos {Math.round(s.pos * 100)}%
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex justify-between text-[11px] text-ink-faint"><span>{fmtDay(liveDays.slice(-45)[0].date)}</span><Legend /><span>{fmtDay(liveDays[liveDays.length - 1].date)}</span></div>
            </Card>
          )}

          <Card title="Judul berita dan labelnya" sub={`${items.length} judul terbaru yang dipakai sebagai data. Klik judul untuk membaca berita aslinya.`}>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <div className="flex gap-1 rounded-2xl bg-paper p-1 ring-1 ring-paper-line">
                {(["all", ...LABELS] as const).map((k) => (
                  <button key={k} onClick={() => { setFilter(k); setShown(30); }} className={`relative rounded-xl px-3 py-1.5 text-[13px] ${filter === k ? "text-white" : "text-ink-soft"}`}>
                    {filter === k && <motion.span layoutId="sentFilter" className="absolute inset-0 rounded-xl bg-ink" transition={{ duration: 0.35, ease: EASE }} />}
                    <span className="relative">{k === "all" ? "Semua" : NAME[k]} <span className="opacity-60">{counts[k]}</span></span>
                  </button>
                ))}
              </div>
              <select value={src} onChange={(e) => { setSrc(e.target.value); setShown(30); }} className="rounded-2xl bg-paper px-3 py-2 text-[13px] ring-1 ring-paper-line outline-none">
                {sources.map((s) => <option key={s} value={s}>{s === "semua" ? "Semua sumber" : s}</option>)}
              </select>
              <input value={q} onChange={(e) => { setQ(e.target.value); setShown(30); }} placeholder="Cari kata di judul…" className="min-w-[180px] flex-1 rounded-2xl bg-paper px-4 py-2 text-[13px] ring-1 ring-paper-line outline-none focus:ring-ink" />
            </div>
            <ul className="divide-y divide-paper-line">
              <AnimatePresence initial={false}>
                {filtered.slice(0, shown).map((it) => (
                  <motion.li key={it.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="flex items-start gap-3 py-3">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: COLOR[it.label] }} />
                    <div className="min-w-0 flex-1">
                      {it.url ? (
                        <a href={it.url} target="_blank" rel="noopener noreferrer" className="text-[15px] leading-snug text-ink hover:underline">{it.headline}</a>
                      ) : <span className="text-[15px] leading-snug">{it.headline}</span>}
                      <div className="mt-1 text-xs text-ink-faint">
                        {it.source} · {fmtTime(it.published || it.collected)} WIB{it.via === "gdelt" ? " · via GDELT" : ""}
                        {it.rule && <span className="text-ink-mute"> · dikoreksi: “{it.rule}”</span>}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Pill label={it.label} score={it.score} rule={it.rule} />
                      {it.scope === "luar" && <span title="Berita luar negeri: ditampilkan, tetapi tidak dihitung dalam IKP Indonesia" className="rounded-full bg-paper px-2 py-0.5 text-[10px] text-ink-faint ring-1 ring-paper-line">luar negeri · tidak dihitung</span>}
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            {!filtered.length && <p className="py-6 text-center text-sm text-ink-faint">{items.length ? "Tidak ada judul yang cocok." : "Daftar judul muncul setelah pengumpulan berikutnya (tiap 30 menit)."}</p>}
            {filtered.length > shown && (
              <div className="mt-4 text-center">
                <button onClick={() => setShown((n) => n + 30)} className="rounded-full px-5 py-2 text-sm ring-1 ring-paper-line transition hover:bg-paper">Tampilkan lebih banyak ({filtered.length - shown})</button>
              </div>
            )}
          </Card>

          {live.meta.relative && (
            <Card title="Bagaimana IKP hari ini dihitung" sub="IKP adalah indeks relatif: 50 berarti tingkat ketidaktentuan normal, di atas 50 lebih bergejolak dari biasanya.">
              <div className="grid gap-4 text-sm md:grid-cols-4">
                {[
                  { k: "Proporsi berita negatif hari ini", v: `${(live.meta.relative.pNeg * 100).toFixed(1)}%` },
                  { k: "Proporsi normal (acuan)", v: `${(live.meta.relative.baselineMean * 100).toFixed(1)}% ± ${(live.meta.relative.baselineSd * 100).toFixed(1)}` },
                  { k: "Simpangan dari normal (z)", v: `${live.meta.relative.zNeg >= 0 ? "+" : ""}${live.meta.relative.zNeg.toFixed(2)}` },
                  { k: "Hari acuan", v: `${live.meta.relative.baselineDays} hari live` },
                ].map((x) => (
                  <div key={x.k} className="rounded-2xl bg-paper p-4 ring-1 ring-paper-line">
                    <div className="text-xs text-ink-mute">{x.k}</div>
                    <div className="mt-1 text-lg font-medium tabular-nums">{x.v}</div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs leading-relaxed text-ink-mute">
                IKP = 50 + 12 × (0,7·z<sub>negatif</sub> + 0,3·z<sub>volume</sub>), dibatasi 0–100 lalu dihaluskan (EWMA). Komponen volume baru dipakai setelah 14 hari data.
                {live.meta.relative.priorWeight > 0.2 && (
                  <> Karena data live masih sedikit, acuan normal masih bergantung pada asumsi awal (proporsi negatif 15% ± 6%) dengan bobot {Math.round(live.meta.relative.priorWeight * 100)}%. Bobot asumsi ini menyusut otomatis seiring bertambahnya hari pengumpulan, sehingga angka IKP minggu-minggu awal sebaiknya dibaca dengan hati-hati.</>
                )}
                {(() => {
                  const cer = Object.values(live.meta.ceremonialSkipped ?? {}).reduce((a, b) => a + b, 0);
                  const fr = live.meta.foreignToday ?? 0;
                  return cer || fr ? <> Tidak dihitung pada pengumpulan terakhir: {cer ? `${cer} berita seremonial (peresmian, penghargaan, agenda wisata, dan sejenisnya)` : ""}{cer && fr ? " dan " : ""}{fr ? `${fr} berita luar negeri hari ini` : ""}.</> : null;
                })()}
              </p>
            </Card>
          )}

          <div className="rounded-3xl bg-paper p-5 text-xs leading-relaxed text-ink-mute ring-1 ring-paper-line">
            <span className="font-medium text-ink-soft">Cara membaca. </span>
            {usesModel ? (
              <>
                Label diberikan dua tahap. Pertama, model IndoRoBERTa (w11wo/indonesian-roberta-base-sentiment-classifier) menilai tiap judul; persentase menunjukkan keyakinan model.
                Model ini dilatih dari ulasan, sehingga cenderung menilai berita politik sebagai netral. Karena itu, judul berlabel netral yang memuat kata bernada kuat
                (misalnya tersangka, kerusuhan, demo, mundur, atau penghargaan, kesepakatan) dikoreksi oleh leksikon politik dan ditandai “aturan”
                {live.meta.ruleOverridesToday ? ` (${live.meta.ruleOverridesToday} judul hari ini)` : ""}. Pendekatan ini sementara, sampai model IndoBERT yang dilatih khusus untuk berita politik tersedia.
              </>
            ) : <>Label diberikan oleh leksikon kata sederhana (model belum aktif).</>}{" "}
            Klasifikasi otomatis bisa keliru, terutama untuk sindiran atau judul yang ambigu. Sentimen mengukur nada pemberitaan, bukan kebenaran isi atau penilaian terhadap tokoh dan partai.
            Judul ditampilkan apa adanya dari media sumber. Pembaruan terakhir: {fmtUpdated(live.meta.updatedAt)}.
            {todayItems.length < ts.n ? ` Daftar judul memuat ${items.length} berita terbaru; komposisi harian dihitung dari semua berita hari itu.` : ""}
          </div>
        </div>
      )}
    </section>
  );
}
