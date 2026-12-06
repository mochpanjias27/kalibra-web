"use client";
import Link from "next/link";
import { motion, useScroll, useMotionValueEvent } from "framer-motion";
import { useState } from "react";
import { EASE } from "./ui";

export function Logo() {
  const dots = [
    [2, 14], [6, 10], [10, 6], [14, 2], [6, 16], [10, 12], [14, 8], [18, 4], [10, 18], [14, 14], [18, 10],
  ];
  return (
    <Link href="/" className="flex items-center gap-2" aria-label="Kalibra beranda">
      <svg width="26" height="22" viewBox="0 0 22 22" aria-hidden>
        {dots.map(([x, y], i) => (
          <motion.circle
            key={i}
            cx={x}
            cy={y}
            r={i % 3 === 0 ? 1.6 : 1.25}
            fill={i % 4 === 0 ? "#e8893a" : "#6c9a43"}
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 + i * 0.04, duration: 0.4, ease: EASE }}
          />
        ))}
      </svg>
      <span className="text-[22px] font-medium tracking-tight">
        <span className="text-leaf-600">kali</span>bra
      </span>
    </Link>
  );
}

const LINKS = [
  { href: "/#cara-kerja", label: "Cara Kerja" },
  { href: "/#peristiwa", label: "Peristiwa" },
  { href: "/#metodologi", label: "Metodologi" },
  { href: "/sentimen", label: "Sentimen" },
  { href: "/pasar", label: "Pasar" },
  { href: "/simulasi", label: "Simulasi" },
];

export function Nav() {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  useMotionValueEvent(scrollY, "change", (v) => setScrolled(v > 12));
  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: EASE }}
      className={`sticky top-0 z-50 transition-colors duration-300 ${scrolled ? "bg-paper/80 backdrop-blur-md" : "bg-transparent"}`}
    >
      <div className="mx-auto flex max-w-[1240px] items-center justify-between px-5 py-4 md:px-8">
        <Logo />
        <nav className="hidden items-center gap-8 text-[15px] text-ink-soft md:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="group relative py-1 transition-colors hover:text-ink">
              {l.label}
              <span className="absolute -bottom-0.5 left-0 h-px w-full origin-left scale-x-0 bg-ink transition-transform duration-300 group-hover:scale-x-100" />
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <a
            href="#metodologi"
            aria-label="Tentang riset"
            className="hidden h-11 w-11 place-items-center rounded-full ring-1 ring-paper-line transition hover:bg-white md:grid"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
              <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.6" />
              <path d="M5 20c1.4-3.3 4-5 7-5s5.6 1.7 7 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </a>
          <Link href="/simulasi" className="rounded-full px-5 py-2.5 text-[15px] ring-1 ring-paper-line transition hover:bg-white">
            Coba Simulasi
          </Link>
        </div>
      </div>
      <div className={`mx-auto h-px max-w-[1240px] bg-paper-line transition-opacity ${scrolled ? "opacity-0" : "opacity-100"}`} />
    </motion.header>
  );
}
