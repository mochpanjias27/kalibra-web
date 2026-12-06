"use client";
import { motion } from "framer-motion";
import { fmtUpdated, type IkpState } from "@/lib/useLiveIkp";

export function LiveBadge({ state }: { state: IkpState }) {
  if (state.status === "loading")
    return <span className="inline-flex items-center gap-2 rounded-full bg-paper px-3 py-1 text-xs text-ink-mute ring-1 ring-paper-line">memuat IKP…</span>;
  if (state.status !== "live")
    return <span className="inline-flex items-center gap-2 rounded-full bg-paper px-3 py-1 text-xs text-ink-mute ring-1 ring-paper-line"><span className="h-1.5 w-1.5 rounded-full bg-ink-faint" />Data ilustratif</span>;
  const m = state.meta;
  return (
    <motion.span initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="inline-flex flex-wrap items-center gap-2 rounded-full bg-leaf-50 px-3 py-1 text-xs text-leaf-700 ring-1 ring-leaf-500/30">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-leaf-500 opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-leaf-500" />
      </span>
      Live · {fmtUpdated(m.updatedAt)} · {m.articlesToday ?? 0} berita hari ini
    </motion.span>
  );
}

export function LiveNote({ state }: { state: IkpState }) {
  if (state.status !== "live") return <>Ilustrasi sintetis — pengumpul data live belum aktif.</>;
  const m = state.meta;
  const src = Object.entries(m.sources || {}).filter(([, n]) => n > 0).map(([s]) => s).join(", ");
  return (
    <>
      Sumber: {src || "GDELT dan RSS berita"} · sentimen {/^(hf|lokal):/.test(m.method ?? "") ? "model IndoRoBERTa + leksikon politik" : "leksikon cadangan"}
      {m.proxyDays ? ` · ${m.proxyDays} hari awal berupa proksi tone GDELT` : ""}. Hanya angka agregat yang disimpan.
    </>
  );
}
