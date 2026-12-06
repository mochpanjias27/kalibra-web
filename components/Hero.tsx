"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { motion } from "framer-motion";
import { EASE, PillButton, RevealWords } from "./ui";

/** Coretan tangan di bawah kata kunci (path digambar bertahap). */
function Scribble() {
  return (
    <svg className="pointer-events-none absolute -bottom-2 left-[-2%] w-[104%]" viewBox="0 0 320 30" fill="none" aria-hidden>
      <motion.path
        d="M4 22 C 60 6, 120 4, 170 14 S 230 28, 200 20 S 250 6, 316 12"
        stroke="#7fae5a"
        strokeWidth="3.2"
        strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0 } as any}
        animate={{ pathLength: 1, opacity: 1 } as any}
        transition={{ duration: 1.2, ease: EASE, delay: 0.9 }}
      />
    </svg>
  );
}

export function Hero() {
  return (
    <section className="mx-auto max-w-[1240px] px-5 pb-10 pt-12 md:px-8 md:pt-16">
      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE, delay: 0.1 }}
        className="mb-4 text-[13px] font-medium uppercase tracking-[0.14em] text-leaf-600"
      >
        Platform Pendukung Keputusan
      </motion.p>
      <div className="grid gap-10 lg:grid-cols-[1.8fr_1fr] md:items-end">
        <h1 className="text-[40px] font-normal leading-[1.06] tracking-[-0.02em] sm:text-[50px] lg:text-[56px] xl:text-[60px]">
          <RevealWords text="Investasi yang tetap" delay={0.15} />{" "}
          <span className="relative inline-block">
            <RevealWords text="tenang" delay={0.33} />
            <Scribble />
          </span>
          <br />
          <RevealWords text="saat politik bergejolak" delay={0.42} />
        </h1>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.7 }}
          className="pb-2"
        >
          <p className="mb-7 max-w-md text-[18px] leading-snug text-ink-soft">
            Optimisasi portofolio <em>robust</em> CVaR yang ukuran ketidaktentuannya dikalibrasi oleh sentimen publik
            terhadap politik Indonesia — dalam satu alat simulasi.
          </p>
          <PillButton href="/simulasi">Mulai Simulasi</PillButton>
        </motion.div>
      </div>
    </section>
  );
}
