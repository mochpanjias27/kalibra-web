"use client";
import { motion } from "framer-motion";
import { useMemo } from "react";
import { useEvents } from "@/lib/useEvents";
import { nsfdProject } from "@/lib/model";
import { useLiveIkp } from "@/lib/useLiveIkp";
import { LiveBadge, LiveNote } from "./LiveBadge";
import { IkpChart } from "./charts";
import { EASE, PillButton, Reveal } from "./ui";

const STEPS = [
  { n: "01", t: "Kumpulkan teks politik", d: "Judul berita politik dari media nasional dikumpulkan otomatis; berita seremonial dan luar negeri disaring." },
  { n: "02", t: "Ukur ketidaktentuan", d: "Model bahasa Indonesia mengklasifikasi sentimen; proporsi berita negatif dan volumenya dibandingkan dengan hari-hari biasa menjadi IKP harian (50 = normal)." },
  { n: "03", t: "Proyeksikan dinamikanya", d: "Model kompartemen S–P–N–R dengan skema NSFD memproyeksikan IKP beberapa hari ke depan." },
  { n: "04", t: "Optimalkan dengan aman", d: "Radius himpunan ambiguitas Wasserstein dikalibrasi IKP; CVaR terburuk diminimalkan sebagai program linear." },
];

export function HowItWorks() {
  return (
    <section id="cara-kerja" className="mx-auto max-w-[1240px] scroll-mt-24 px-5 py-20 md:px-8">
      <Reveal>
        <p className="mb-3 text-[13px] font-medium uppercase tracking-[0.14em] text-leaf-600">Cara kerja</p>
        <h2 className="max-w-2xl text-[34px] leading-[1.1] tracking-[-0.02em] md:text-[46px]">Dari percakapan publik menjadi keputusan portofolio</h2>
      </Reveal>
      <div className="mt-12 grid gap-4 md:grid-cols-4">
        {STEPS.map((s, i) => (
          <Reveal key={s.n} delay={i * 0.1}>
            <motion.div whileHover={{ y: -6 }} transition={{ duration: 0.4, ease: EASE }} className="group h-full rounded-4xl bg-white p-6 shadow-soft ring-1 ring-paper-line">
              <div className="mb-10 flex items-center justify-between">
                <span className="font-mono text-sm text-ink-faint">{s.n}</span>
                <span className="h-2 w-2 rounded-full bg-leaf-300 transition-all duration-500 group-hover:w-8 group-hover:bg-amber-400" />
              </div>
              <h3 className="mb-2 text-xl font-medium tracking-tight">{s.t}</h3>
              <p className="text-[15px] leading-relaxed text-ink-mute">{s.d}</p>
            </motion.div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function EventsSection() {
  const EVENTS = useEvents();
  const live = useLiveIkp();
  const ikp = live.series;
  const proj = useMemo(() => nsfdProject(ikp[ikp.length - 1].value, 20), [ikp]);
  return (
    <section id="peristiwa" className="scroll-mt-24 bg-white py-20">
      <div className="mx-auto max-w-[1240px] px-5 md:px-8">
        <div className="grid gap-10 md:grid-cols-[1fr_1.1fr]">
          <Reveal>
            <p className="mb-3 text-[13px] font-medium uppercase tracking-[0.14em] text-leaf-600">Peristiwa 2025–2026</p>
            <h2 className="text-[34px] leading-[1.1] tracking-[-0.02em] md:text-[46px]">Politik bergerak, pasar ikut bereaksi</h2>
            <p className="mt-5 max-w-md text-[17px] leading-relaxed text-ink-mute">
              Reaksinya tidak selalu searah dengan nada berita — karena itu Kalibra memakai sentimen untuk mengukur{" "}
              <span className="text-ink">besarnya</span> ketidaktentuan, bukan menebak arah harga.
            </p>
          </Reveal>
          <Reveal delay={0.15}>
            <div className="rounded-4xl bg-paper p-5 ring-1 ring-paper-line">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-medium">Indeks Ketidaktentuan Politik</span>
                <span className="flex items-center gap-3 text-xs text-ink-mute">
                  <span className="flex items-center gap-1"><span className="h-0.5 w-4 bg-[#c96f2d]" />IKP</span>
                  <span className="flex items-center gap-1"><span className="h-0.5 w-4 border-t-2 border-dashed border-leaf-600" />Proyeksi NSFD</span>
                </span>
              </div>
              <div className="mb-3"><LiveBadge state={live} /></div>
              <IkpChart key={live.status} data={ikp} projection={proj} height={240} />
              <p className="mt-2 text-[11px] text-ink-faint"><LiveNote state={live} /></p>
            </div>
          </Reveal>
        </div>

        <div className="relative mt-16">
          <div className="absolute left-[7px] top-0 h-full w-px bg-paper-line md:left-1/2" />
          {EVENTS.map((e, i) => (
            <motion.div
              key={e.date}
              initial={{ opacity: 0, x: i % 2 ? 30 : -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.7, ease: EASE }}
              className={`relative mb-6 pl-8 md:w-1/2 md:pl-0 ${i % 2 ? "md:ml-auto md:pl-10" : "md:pr-10 md:text-right"}`}
            >
              <span className={`absolute left-0 top-6 h-[15px] w-[15px] rounded-full border-2 border-white ring-1 ring-paper-line ${e.tone === "naik" ? "bg-leaf-500" : e.tone === "turun" ? "bg-amber-500" : "bg-ink-faint"} ${i % 2 ? "md:-left-[7px]" : "md:left-auto md:-right-[8px]"}`} />
              <div className="rounded-3xl bg-paper p-5 ring-1 ring-paper-line">
                <div className="font-mono text-xs text-ink-faint">
                  {new Date(e.date).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}
                </div>
                <div className="mt-1 text-[17px] font-medium tracking-tight">{e.title}</div>
                <div className="mt-1 text-[14px] text-ink-mute">{e.reaction}</div>
                <div className="mt-2 text-[11px] text-ink-faint">Sumber: {e.source}</div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Methodology() {
  const items = [
    { k: "Ukuran risiko", v: "Conditional Value-at-Risk (Rockafellar & Uryasev, 2000) — rata-rata kerugian pada skenario terburuk." },
    { k: "Ketidaktentuan", v: "Bola Wasserstein di sekitar distribusi empiris (Mohajerin Esfahani & Kuhn, 2018), radius εₜ = ε₀(1 + γ·IKP̂)." },
    { k: "Pembeda", v: "Berbeda dengan SRO (Nguyen, 2024) yang menggeser pusat himpunan, sentimen di sini mengatur ukuran himpunan." },
    { k: "Komputasi", v: "Reformulasi program linear sehingga dapat diselesaikan langsung di peramban dalam hitungan milidetik." },
  ];
  return (
    <section id="metodologi" className="mx-auto max-w-[1240px] scroll-mt-24 px-5 py-20 md:px-8">
      <div className="grid gap-12 md:grid-cols-[1fr_1.2fr]">
        <Reveal>
          <p className="mb-3 text-[13px] font-medium uppercase tracking-[0.14em] text-leaf-600">Metodologi</p>
          <h2 className="text-[34px] leading-[1.1] tracking-[-0.02em] md:text-[46px]">Dibangun dari riset kolaborasi tiga perguruan tinggi</h2>
          <p className="mt-5 max-w-md text-[17px] leading-relaxed text-ink-mute">
            Universitas Padjadjaran, Universitas Diponegoro, dan Universitas Brawijaya — Riset Kolaborasi Dalam Negeri Skema A.2, Hibah EQUITY-WCU 2026–2027.
          </p>
          <div className="mt-8"><PillButton href="/simulasi">Coba sekarang</PillButton></div>
        </Reveal>
        <div className="divide-y divide-paper-line rounded-4xl bg-white px-6 ring-1 ring-paper-line">
          {items.map((it, i) => (
            <Reveal key={it.k} delay={i * 0.08}>
              <div className="grid gap-2 py-6 md:grid-cols-[150px_1fr]">
                <span className="text-sm font-medium text-ink-soft">{it.k}</span>
                <span className="text-[15px] leading-relaxed text-ink-mute">{it.v}</span>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-paper-line">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-5 py-10 text-sm text-ink-mute md:flex-row md:items-center md:justify-between md:px-8">
        <p className="max-w-2xl">
          Kalibra adalah prototipe riset untuk <strong className="font-medium text-ink-soft">edukasi dan simulasi keputusan</strong>, bukan nasihat investasi.
          Parameter aset dan skenario masih ilustratif; IKP dan label sentimen dihasilkan otomatis dari berita publik dan bisa keliru. Hasil masa lalu dan simulasi tidak menjamin hasil di masa depan.
        </p>
        <p className="shrink-0">© 2026 Unpad · Undip · UB</p>
      </div>
    </footer>
  );
}
