"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { ASSETS, PROFILES, type RiskProfile } from "@/lib/data";
import { epsFromIkp, nsfdProject, optimize, projectWealth, scenarios } from "@/lib/model";
import { AllocationBars, FanChart, IkpChart } from "./charts";
import { useLiveIkp } from "@/lib/useLiveIkp";
import { LiveBadge, LiveNote } from "./LiveBadge";
import { Counter, EASE, pct, rupiah, rupiahShort } from "./ui";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-sm font-medium text-ink-soft">{label}</span>
        {hint && <span className="text-xs text-ink-faint">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

function MoneyInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center rounded-2xl bg-paper px-4 ring-1 ring-paper-line focus-within:ring-ink">
      <span className="text-ink-faint">Rp</span>
      <input
        inputMode="numeric"
        className="w-full bg-transparent px-2 py-3 tabular-nums outline-none"
        value={new Intl.NumberFormat("id-ID").format(value)}
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "")) || 0)}
      />
    </div>
  );
}

function Step({ n, title, children, delay = 0 }: { n: number; title: string; children: React.ReactNode; delay?: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay }} className="border-b border-paper-line py-6 first:pt-0 last:border-0 last:pb-0">
      <div className="mb-4 flex items-center gap-3">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-ink font-mono text-xs text-white">{n}</span>
        <h3 className="text-[17px] font-medium tracking-tight">{title}</h3>
      </div>
      <div className="space-y-4">{children}</div>
    </motion.div>
  );
}

function Kpi({ label, value, format, sub, tone = "ink", delay = 0 }: { label: string; value: number; format: (v: number) => string; sub?: string; tone?: "ink" | "leaf" | "amber"; delay?: number }) {
  const color = tone === "leaf" ? "text-leaf-700" : tone === "amber" ? "text-amber-500" : "text-ink";
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay }} className="rounded-3xl bg-white p-5 ring-1 ring-paper-line">
      <div className="text-xs text-ink-mute">{label}</div>
      <Counter value={value} format={format} className={`mt-2 block text-[26px] font-medium tracking-tight tabular-nums ${color}`} />
      {sub && <div className="mt-1 text-xs text-ink-faint">{sub}</div>}
    </motion.div>
  );
}

export default function Simulator() {
  const [initial, setInitial] = useState(50_000_000);
  const [monthly, setMonthly] = useState(1_000_000);
  const [months, setMonths] = useState(36);
  const [target, setTarget] = useState(100_000_000);
  const [profile, setProfile] = useState<RiskProfile>("moderat");
  const [selected, setSelected] = useState<string[]>(ASSETS.map((a) => a.id));
  const [calibrate, setCalibrate] = useState(true);
  const [override, setOverride] = useState<number | null>(null);

  const live = useLiveIkp();
  const ikp = live.series;
  const ikpNow = ikp[ikp.length - 1].value;
  const ikpUsed = override ?? ikpNow;

  const dIkp = useDeferredValue(ikpUsed);
  const dSel = useDeferredValue(selected);
  const dProfile = useDeferredValue(profile);
  const dCal = useDeferredValue(calibrate);

  const proj = useMemo(() => nsfdProject(dIkp, 20), [dIkp]);
  const ikpHat = proj[4];
  const assets = useMemo(() => ASSETS.filter((a) => dSel.includes(a.id)), [dSel]);
  const scen = useMemo(() => scenarios(dIkp, 240, 7, assets), [dIkp, assets]);

  const model = useMemo(() => {
    const prof = PROFILES[dProfile];
    const hasNonEq = assets.some((a) => a.group !== "saham");
    const equityCap = hasNonEq ? prof.equityCap : 1;
    const assetCap = Math.max(prof.assetCap, 1 / assets.length + 1e-6);
    const epsBase = epsFromIkp(0);
    const epsCal = dCal ? epsFromIkp(ikpHat) : epsBase;
    const base = optimize({ assets, scen, alpha: prof.alpha, eps: epsBase, assetCap, equityCap });
    const robust = optimize({ assets, scen, alpha: prof.alpha, eps: epsCal, assetCap, equityCap });
    return { prof, base, robust, epsCal, epsBase };
  }, [assets, scen, dProfile, dCal, ikpHat]);

  const wealth = useMemo(() => projectWealth(model.robust.w, scen, months, initial, monthly, target), [model.robust.w, scen, months, initial, monthly, target]);

  const toggleAsset = useCallback((id: string) => {
    setSelected((s) => (s.includes(id) ? (s.length > 3 ? s.filter((x) => x !== id) : s) : [...s, id]));
  }, []);

  const changes = useMemo(() => {
    const d = assets.map((a, i) => ({ a, d: model.robust.w[i] - model.base.w[i] })).sort((x, y) => y.d - x.d);
    return { up: d.filter((x) => x.d > 0.01).slice(0, 2), down: d.filter((x) => x.d < -0.01).slice(-2).reverse() };
  }, [assets, model]);

  // Skala relatif: 50 = tingkat ketidaktentuan normal.
  const level = ikpUsed < 40 ? "di bawah normal" : ikpUsed < 60 ? "normal" : ikpUsed < 75 ? "tinggi" : "sangat tinggi";
  const busy = dIkp !== ikpUsed || dSel !== selected || dProfile !== profile;

  return (
    <section className="mx-auto max-w-[1240px] px-5 pb-20 pt-8 md:px-8">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="mb-8">
        <p className="mb-2 text-[13px] font-medium uppercase tracking-[0.14em] text-leaf-600">Simulasi keputusan</p>
        <h1 className="text-[36px] leading-[1.08] tracking-[-0.02em] md:text-[48px]">Susun portofolio yang tahan gejolak</h1>
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        {/* Panel masukan */}
        <aside className="h-fit rounded-4xl bg-white p-6 shadow-soft ring-1 ring-paper-line lg:sticky lg:top-24">
          <Step n={1} title="Dana dan tujuan" delay={0.05}>
            <Field label="Dana awal"><MoneyInput value={initial} onChange={setInitial} /></Field>
            <Field label="Setoran per bulan"><MoneyInput value={monthly} onChange={setMonthly} /></Field>
            <Field label="Horizon" hint={`${months} bulan`}>
              <input type="range" min={6} max={60} step={6} value={months} onChange={(e) => setMonths(+e.target.value)} className="w-full" />
            </Field>
            <Field label="Target dana"><MoneyInput value={target} onChange={setTarget} /></Field>
          </Step>
          <Step n={2} title="Profil risiko" delay={0.12}>
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-paper p-1 ring-1 ring-paper-line">
              {(Object.keys(PROFILES) as RiskProfile[]).map((k) => (
                <button key={k} onClick={() => setProfile(k)} className={`relative rounded-xl px-2 py-2 text-[13px] ${profile === k ? "text-white" : "text-ink-soft"}`}>
                  {profile === k && <motion.span layoutId="prof" className="absolute inset-0 rounded-xl bg-ink" transition={{ duration: 0.4, ease: EASE }} />}
                  <span className="relative">{PROFILES[k].label}</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-ink-mute">{PROFILES[profile].desc}. Porsi saham maks {pct(PROFILES[profile].equityCap, 0)}, tingkat ekor α = {pct(PROFILES[profile].alpha, 0)}.</p>
          </Step>
          <Step n={3} title="Instrumen yang dipertimbangkan" delay={0.19}>
            <div className="flex flex-wrap gap-2">
              {ASSETS.map((a) => {
                const on = selected.includes(a.id);
                return (
                  <motion.button key={a.id} whileTap={{ scale: 0.95 }} onClick={() => toggleAsset(a.id)} title={a.note}
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] ring-1 transition ${on ? "bg-ink text-white ring-ink" : "bg-white text-ink-mute ring-paper-line hover:text-ink"}`}>
                    <span className="h-2 w-2 rounded-full" style={{ background: a.color }} />
                    {a.short}
                  </motion.button>
                );
              })}
            </div>
            <p className="text-xs text-ink-faint">Minimal tiga instrumen.</p>
          </Step>
          <Step n={4} title="Ketidaktentuan politik" delay={0.26}>
            <div className="flex items-center justify-between rounded-2xl bg-paper px-4 py-3 ring-1 ring-paper-line">
              <span className="text-sm text-ink-soft">Kalibrasi sentimen</span>
              <button onClick={() => setCalibrate((v) => !v)} aria-pressed={calibrate} className={`relative h-7 w-12 rounded-full transition-colors ${calibrate ? "bg-leaf-500" : "bg-ink-faint"}`}>
                <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 32 }} className={`absolute top-1 h-5 w-5 rounded-full bg-white ${calibrate ? "right-1" : "left-1"}`} />
              </button>
            </div>
            <Field label="Skenario IKP" hint={override === null ? (live.status === "live" ? "live" : "terkini") : "skenario"}>
              <input type="range" min={0} max={100} value={Math.round(ikpUsed)} onChange={(e) => setOverride(+e.target.value)} className="w-full" />
            </Field>
            <div className="flex items-center justify-between text-xs">
              <span className="text-ink-mute">IKP {ikpUsed.toFixed(0)} · {level}</span>
              {override !== null && <button onClick={() => setOverride(null)} className="text-leaf-600 underline-offset-2 hover:underline">kembali ke terkini</button>}
            </div>
          </Step>
        </aside>

        {/* Hasil */}
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <Kpi label="Return harapan / tahun" value={model.robust.expRet} format={(v) => pct(v)} tone="leaf" delay={0.1} />
            <Kpi label="CVaR bulanan (dana awal)" value={model.robust.cvar * initial} format={(v) => rupiahShort(v)} sub={`${pct(model.robust.cvar)} pada ${pct(1 - model.prof.alpha, 0)}`} tone="amber" delay={0.16} />
            <Kpi label="CVaR terburuk (robust)" value={model.robust.wcCvar} format={(v) => pct(v)} sub={`radius ε = ${model.epsCal.toFixed(4)}`} delay={0.22} />
            <Kpi label="Peluang capai target" value={wealth.probTarget} format={(v) => pct(v, 0)} sub={`dalam ${months} bulan`} tone="leaf" delay={0.28} />
          </div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE, delay: 0.2 }} className="rounded-4xl bg-white p-6 ring-1 ring-paper-line">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-medium tracking-tight">Alokasi yang disarankan</h2>
                <p className="text-sm text-ink-mute">Bayangan abu-abu = tanpa kalibrasi sentimen (radius konstan).</p>
              </div>
              <AnimatePresence>
                {busy && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="rounded-full bg-paper px-3 py-1 text-xs text-ink-mute ring-1 ring-paper-line">menghitung…</motion.span>}
              </AnimatePresence>
            </div>
            <AllocationBars items={assets.map((a, i) => ({ label: a.name, color: a.color, w: model.robust.w[i], base: model.base.w[i] }))} />
            <div className="mt-6 rounded-3xl bg-paper p-4 text-sm leading-relaxed text-ink-soft ring-1 ring-paper-line">
              <span className="font-medium text-ink">Mengapa begini? </span>
              {!calibrate ? (
                <>Kalibrasi sentimen dimatikan, sehingga radius ketidaktentuan tetap. Aktifkan untuk melihat penyesuaian terhadap kondisi politik.</>
              ) : changes.up.length || changes.down.length ? (
                <>
                  Dengan IKP {level} ({ikpUsed.toFixed(0)}), himpunan skenario terburuk diperlebar sehingga portofolio
                  {changes.up.length ? <> menambah {changes.up.map((c) => c.a.short).join(" dan ")}</> : null}
                  {changes.up.length && changes.down.length ? " serta" : ""}
                  {changes.down.length ? <> mengurangi {changes.down.map((c) => c.a.short).join(" dan ")}</> : null}
                  , dan menyebar bobot agar tidak bergantung pada satu instrumen.
                </>
              ) : (
                <>Pada tingkat ketidaktentuan ini, alokasi robust hampir sama dengan alokasi tanpa kalibrasi.</>
              )}
            </div>
          </motion.div>

          <div className="grid gap-6 xl:grid-cols-2">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE, delay: 0.3 }} className="rounded-4xl bg-white p-6 ring-1 ring-paper-line">
              <h2 className="text-xl font-medium tracking-tight">Proyeksi dana</h2>
              <p className="mb-3 text-sm text-ink-mute">Persentil 5–95 (muda) dan 25–75 (tua); garis = median.</p>
              <FanChart bands={wealth.bands} target={target} height={300} />
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                {(["p5", "p50", "p95"] as const).map((k) => (
                  <div key={k} className="rounded-2xl bg-paper py-2 ring-1 ring-paper-line">
                    <div className="text-ink-faint">{k === "p5" ? "Pesimis" : k === "p50" ? "Median" : "Optimis"}</div>
                    <div className="font-medium tabular-nums">{rupiahShort(wealth.bands[months][k])}</div>
                  </div>
                ))}
              </div>
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE, delay: 0.36 }} className="rounded-4xl bg-white p-6 ring-1 ring-paper-line">
              <h2 className="text-xl font-medium tracking-tight">Ketidaktentuan politik</h2>
              <p className="mb-3 text-sm text-ink-mute">IKP harian dan proyeksi 20 hari (model S–P–N–R, skema NSFD).</p>
              <div className="mb-3"><LiveBadge state={live} /></div>
              <IkpChart key={live.status} data={ikp} projection={nsfdProject(ikpNow, 20)} height={300} />
              <p className="mt-2 text-[11px] text-ink-faint"><LiveNote state={live} /> Proyeksi 5 hari dipakai untuk radius: IKP̂ = {ikpHat.toFixed(1)}.</p>
            </motion.div>
          </div>

          <p className="text-xs leading-relaxed text-ink-faint">
            Prototipe edukasi dan simulasi, bukan nasihat investasi. Parameter aset dan skenario bersifat ilustratif{live.status === "live" ? "; IKP dihitung otomatis dari berita publik" : "; IKP ilustratif"}.
            Versi riset memakai data BEI, DJPPR, Bank Indonesia, dan IKP dari IndoBERT. Total dana awal {rupiah(initial)}.
          </p>
        </div>
      </div>
    </section>
  );
}
