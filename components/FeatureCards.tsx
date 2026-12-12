"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { ASSETS } from "@/lib/data";
import { useEvents } from "@/lib/useEvents";
import { Arrow, EASE } from "./ui";
import { Donut } from "./charts";

type Card = { key: string; title: string; desc: string; mesh: string; dark?: boolean };
const CARDS: Card[] = [
  { key: "profil", title: "Profil Risiko", desc: "Ceritakan dana, horizon, dan seberapa besar kerugian yang masih bisa Anda terima. Platform menerjemahkannya menjadi batas risiko yang terukur.", mesh: "mesh-blush" },
  { key: "sentimen", title: "Sentimen Politik", desc: "Indeks Ketidaktentuan Politik dibangun dari berita politik berbahasa Indonesia yang dikumpulkan otomatis, lalu diproyeksikan dengan model dinamika sentimen.", mesh: "mesh-amber" },
  { key: "robust", title: "Robust CVaR", desc: "Saat ketidaktentuan naik, himpunan skenario terburuk melebar dan portofolio otomatis lebih hati-hati.", mesh: "mesh-leaf", dark: true },
];

const item = (i: number) => ({
  initial: { opacity: 0, y: 18, filter: "blur(6px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)" },
  exit: { opacity: 0, y: 8, filter: "blur(4px)" },
  transition: { duration: 0.6, ease: EASE, delay: 0.25 + i * 0.12 },
});

function ProfilWidget() {
  const [k, setK] = useState(1);
  useEffect(() => { const t = setInterval(() => setK((v) => (v + 1) % 3), 1400); return () => clearInterval(t); }, []);
  const names = ["Konservatif", "Moderat", "Agresif"];
  return (
    <div className="flex flex-wrap items-end gap-3">
      <motion.div {...item(0)} className="w-[240px] rounded-3xl bg-white p-4 shadow-soft">
        <div className="mb-3 flex items-center justify-between text-xs text-ink-mute">
          <span>Profil Anda</span><span className="rounded-full px-2 py-0.5 ring-1 ring-paper-line">36 bln</span>
        </div>
        <div className="flex gap-1.5">
          {names.map((n, i) => (
            <span key={n} className={`relative rounded-full px-2.5 py-1 text-[11px] ${i === k ? "text-white" : "text-ink-soft"}`}>
              {i === k && <motion.span layoutId="chip" className="absolute inset-0 rounded-full bg-amber-400" transition={{ duration: 0.4, ease: EASE }} />}
              <span className="relative">{n}</span>
            </span>
          ))}
        </div>
        <div className="mt-4 text-[11px] text-ink-mute">Toleransi kerugian bulanan</div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-paper-line">
          <motion.div className="h-full rounded-full bg-leaf-500" animate={{ width: ["30%", "55%", "80%"][k] }} transition={{ duration: 0.6, ease: EASE }} />
        </div>
      </motion.div>
      <motion.div {...item(1)} className="glass w-[170px] rounded-3xl p-4 text-white shadow-glass">
        <div className="text-[11px] opacity-80">Dana awal</div>
        <div className="text-xl font-medium">Rp50 jt</div>
        <div className="mt-2 text-[11px] opacity-80">Target 3 tahun</div>
        <div className="text-base">Rp100 jt</div>
      </motion.div>
    </div>
  );
}

function SentimenWidget() {
  const EVENTS = useEvents();
  const bars = [38, 31, 72, 44, 35, 52, 47];
  const days = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
  return (
    <div className="flex flex-wrap items-end gap-3">
      <motion.div {...item(0)} className="w-[260px] rounded-3xl bg-white p-4 shadow-soft">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="flex items-center gap-2 text-ink-soft"><span className="grid h-6 w-6 place-items-center rounded-full ring-1 ring-paper-line text-[10px]">IKP</span>Ketidaktentuan</span>
          <span className="rounded-full px-2 py-0.5 text-ink-mute ring-1 ring-paper-line">Pekan</span>
        </div>
        <div className="flex h-[92px] items-end gap-1.5">
          {bars.map((b, i) => (
            <div key={i} className="relative flex flex-1 flex-col items-center">
              {i === 2 && <motion.span initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }} className="absolute -top-5 rounded bg-ink px-1 text-[9px] text-white">72</motion.span>}
              <motion.div
                className={`hatch w-full rounded-lg ${i === 2 ? "bg-amber-400" : "bg-leaf-300"}`}
                initial={{ height: 0 }}
                animate={{ height: b * 1.1 }}
                transition={{ duration: 0.7, ease: EASE, delay: 0.4 + i * 0.06 }}
              />
              <span className="mt-1 text-[9px] text-ink-mute">{days[i]}</span>
            </div>
          ))}
        </div>
      </motion.div>
      <motion.div {...item(1)} className="glass w-[250px] rounded-3xl p-3 text-white shadow-glass">
        {EVENTS.slice(-3).map((e) => (
          <div key={e.date} className="flex items-center gap-2 border-b border-white/25 py-2 last:border-0">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${e.tone === "naik" ? "bg-leaf-300" : e.tone === "turun" ? "bg-[#ffd6b0]" : "bg-white"}`} />
            <span className="line-clamp-1 text-[12px]">{e.title}</span>
          </div>
        ))}
      </motion.div>
    </div>
  );
}

function RobustWidget() {
  const parts = [0.18, 0.18, 0.18, 0.07, 0.03, 0.18, 0.18].map((w, i) => ({ w, color: ASSETS[[0, 1, 2, 4, 5, 6, 7][i]].color }));
  return (
    <div className="flex flex-wrap items-end gap-3">
      <motion.div {...item(0)} className="flex w-[250px] items-center gap-3 rounded-3xl bg-white p-4 shadow-soft">
        <Donut parts={parts} size={96} />
        <div>
          <div className="text-[11px] text-ink-mute">Alokasi robust</div>
          <div className="text-2xl font-medium text-leaf-700">7 aset</div>
          <div className="text-[11px] text-ink-mute">bobot maks 18%</div>
        </div>
      </motion.div>
      <motion.div {...item(1)} className="glass flex w-[200px] items-center gap-3 rounded-3xl p-4 text-white shadow-glass">
        <svg width="54" height="54" viewBox="0 0 36 36" className="-rotate-90">
          <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="4" />
          <motion.circle cx="18" cy="18" r="15" fill="none" stroke="#f1a75a" strokeWidth="4" strokeLinecap="round" strokeDasharray="94.2" initial={{ strokeDashoffset: 94.2 }} animate={{ strokeDashoffset: 94.2 * 0.38 }} transition={{ duration: 1.1, ease: EASE, delay: 0.5 }} />
        </svg>
        <div>
          <div className="text-[11px] opacity-80">CVaR 95%</div>
          <div className="text-lg font-medium">−2,8%/bln</div>
        </div>
      </motion.div>
    </div>
  );
}

const WIDGETS: Record<string, () => JSX.Element> = { profil: ProfilWidget, sentimen: SentimenWidget, robust: RobustWidget };

/** Sudut bertakik dengan tombol panah (mengikuti referensi). */
function NotchButton({ href }: { href: string }) {
  return (
    <div className="absolute bottom-0 right-0">
      <div className="relative h-[78px] w-[78px] rounded-tl-[28px] bg-paper">
        <span className="absolute -left-[28px] bottom-0 h-[28px] w-[28px]" style={{ background: "radial-gradient(circle at 0 0, transparent 27px, #fafaf9 28px)" }} />
        <span className="absolute -top-[28px] right-0 h-[28px] w-[28px]" style={{ background: "radial-gradient(circle at 0 0, transparent 27px, #fafaf9 28px)" }} />
        <Link href={href} aria-label="Buka simulasi" className="absolute bottom-0 right-0 grid h-[64px] w-[64px] place-items-center rounded-full bg-ink text-white transition-transform hover:scale-105">
          <Arrow />
        </Link>
      </div>
    </div>
  );
}

export function FeatureCards() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setActive((a) => (a + 1) % CARDS.length), 5200);
    return () => clearInterval(t);
  }, [paused]);

  // Buka kartu saat kursor mouse masuk. Jeda singkat mencegah kartu berganti-ganti
  // ketika kursor hanya melintas. Di layar sentuh tetap dengan ketukan.
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverOpen = (i: number) => (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setActive(i), 90);
  };
  const hoverCancel = () => { if (hoverTimer.current) clearTimeout(hoverTimer.current); };
  useEffect(() => hoverCancel, []);

  return (
    <motion.section
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 1, ease: EASE, delay: 0.85 }}
      className="mx-auto max-w-[1240px] px-5 pb-20 md:px-8"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="flex h-[560px] flex-col gap-3 md:h-[500px] md:flex-row">
        {CARDS.map((c, i) => {
          const on = i === active;
          const W = WIDGETS[c.key];
          return (
            <motion.div
              key={c.key}
              onClick={() => setActive(i)}
              onPointerEnter={hoverOpen(i)}
              onPointerLeave={hoverCancel}
              animate={{ flexGrow: on ? 6 : 1 }}
              transition={{ duration: 0.7, ease: EASE }}
              className={`relative min-h-[64px] cursor-pointer overflow-hidden rounded-4xl md:min-w-[96px] ${on ? "" : "hover:brightness-105"}`}
              style={{ flexBasis: 0 }}
            >
              <div className={`mesh ${c.mesh}`}><i /></div>
              <div className="contours" />
              <AnimatePresence mode="wait">
                {on ? (
                  <motion.div key="open" className="relative flex h-full flex-col justify-between p-6 md:p-9" initial="initial" animate="animate" exit="exit">
                    <div className="max-w-md text-white">
                      <motion.h3 {...item(-1)} className="text-[30px] font-medium tracking-tight md:text-[40px]">{c.title}</motion.h3>
                      <motion.p {...item(-0.5)} className="mt-3 text-[16px] leading-snug text-white/85 md:text-[18px]">{c.desc}</motion.p>
                    </div>
                    <div className="pr-20"><W /></div>
                  </motion.div>
                ) : (
                  <motion.div key="closed" className="relative flex h-full items-center justify-center md:items-end md:pb-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                    <span className="text-[22px] font-medium text-white md:text-[34px] md:[writing-mode:vertical-rl] md:rotate-180">{c.title}</span>
                  </motion.div>
                )}
              </AnimatePresence>
              {on && <NotchButton href="/simulasi" />}
            </motion.div>
          );
        })}
      </div>
      <div className="mt-5 flex items-center justify-center gap-2">
        {CARDS.map((c, i) => (
          <button key={c.key} onClick={() => setActive(i)} aria-label={c.title} className="h-1.5 overflow-hidden rounded-full bg-paper-line" style={{ width: i === active ? 44 : 14 }}>
            {i === active && !paused && <motion.span key={active} className="block h-full bg-ink" initial={{ width: 0 }} animate={{ width: "100%" }} transition={{ duration: 5.2, ease: "linear" }} />}
            {i === active && paused && <span className="block h-full w-full bg-ink" />}
          </button>
        ))}
      </div>
    </motion.section>
  );
}
