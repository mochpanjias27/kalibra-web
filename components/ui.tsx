"use client";
import Link from "next/link";
import { motion, useInView, useMotionValue, useSpring, useTransform, animate } from "framer-motion";
import { useEffect, useRef, useState } from "react";

export const EASE = [0.22, 1, 0.36, 1] as const;

/** Tombol pil gelap dengan lingkaran panah (mengikuti referensi). */
export function PillButton({ href, children, onClick, light = false }: { href?: string; children: React.ReactNode; onClick?: () => void; light?: boolean }) {
  const inner = (
    <motion.span
      whileHover="hover"
      whileTap={{ scale: 0.98 }}
      initial="rest"
      animate="rest"
      className={`group inline-flex items-center gap-4 rounded-full py-1.5 pl-6 pr-1.5 text-[15px] font-medium transition-colors ${
        light ? "bg-white text-ink ring-1 ring-paper-line hover:bg-paper" : "bg-ink text-white hover:bg-black"
      }`}
    >
      <span>{children}</span>
      <span className={`relative grid h-10 w-10 place-items-center overflow-hidden rounded-full ${light ? "bg-ink text-white" : "bg-white text-ink"}`}>
        <motion.span variants={{ rest: { x: 0 }, hover: { x: 24 } }} transition={{ duration: 0.35, ease: EASE }} className="absolute">
          <Arrow />
        </motion.span>
        <motion.span variants={{ rest: { x: -24 }, hover: { x: 0 } }} transition={{ duration: 0.35, ease: EASE }} className="absolute">
          <Arrow />
        </motion.span>
      </span>
    </motion.span>
  );
  if (href) return <Link href={href}>{inner}</Link>;
  return (
    <button type="button" onClick={onClick}>
      {inner}
    </button>
  );
}

export function Arrow({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Teks yang muncul kata per kata. */
export function RevealWords({ text, className = "", delay = 0, stagger = 0.06 }: { text: string; className?: string; delay?: number; stagger?: number }) {
  const words = text.split(" ");
  return (
    <span className={className} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-top" aria-hidden>
          <motion.span
            className="inline-block"
            initial={{ y: "110%", opacity: 0 }}
            animate={{ y: "0%", opacity: 1 }}
            transition={{ duration: 0.8, ease: EASE, delay: delay + i * stagger }}
          >
            {w}
            {i < words.length - 1 ? " " : ""}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/** Muncul saat masuk viewport. */
export function Reveal({ children, delay = 0, y = 24, className = "" }: { children: React.ReactNode; delay?: number; y?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.8, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

/** Angka yang berhitung menuju nilai baru. */
export function Counter({ value, format, className = "" }: { value: number; format: (v: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const mv = useMotionValue(0);
  const [txt, setTxt] = useState(format(0));
  useEffect(() => {
    if (!inView) return;
    const c = animate(mv, value, { duration: 0.9, ease: EASE });
    const un = mv.on("change", (v) => setTxt(format(v)));
    return () => { c.stop(); un(); };
  }, [value, inView, mv, format]);
  return <span ref={ref} className={className}>{txt}</span>;
}

/** Efek magnet halus saat kursor mendekat. */
export function Magnetic({ children, strength = 0.25 }: { children: React.ReactNode; strength?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0), y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 200, damping: 18 }), sy = useSpring(y, { stiffness: 200, damping: 18 });
  return (
    <motion.div
      ref={ref}
      style={{ x: sx, y: sy }}
      onMouseMove={(e) => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        x.set((e.clientX - r.left - r.width / 2) * strength);
        y.set((e.clientY - r.top - r.height / 2) * strength);
      }}
      onMouseLeave={() => { x.set(0); y.set(0); }}
      className="inline-block"
    >
      {children}
    </motion.div>
  );
}

export function useParallax(range = 40) {
  const y = useMotionValue(0);
  const t = useTransform(y, [0, 1], [0, range]);
  return { y, t };
}

export const rupiah = (v: number) =>
  "Rp" + new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Math.round(v));
export const rupiahShort = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1e9) return `Rp${(v / 1e9).toLocaleString("id-ID", { maximumFractionDigits: 2 })} M`;
  if (a >= 1e6) return `Rp${(v / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  return rupiah(v);
};
export const pct = (v: number, d = 1) => `${(v * 100).toLocaleString("id-ID", { maximumFractionDigits: d, minimumFractionDigits: d })}%`;
