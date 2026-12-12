import { NextResponse } from "next/server";
import { EVENTS, type PoliticalEvent } from "@/lib/data";
import { fetchRepoJson } from "@/lib/repoData";

// Daftar peristiwa dibaca dari data/events.json di repositori, sehingga bisa diperbarui
// lewat GitHub tanpa deploy ulang. Bila gagal, memakai salinan bawaan di lib/data.ts.
export const revalidate = 600;

const valid = (e: Partial<PoliticalEvent>): e is PoliticalEvent =>
  typeof e?.date === "string" && /^\d{4}-\d\d-\d\d$/.test(e.date) && typeof e.title === "string" && !!e.title;

export async function GET() {
  try {
    const j = await fetchRepoJson<{ events?: Partial<PoliticalEvent>[] }>("events.json", revalidate, process.env.EVENTS_DATA_URL);
    const list = (j?.events ?? []).filter(valid).map((e) => ({
      date: e.date, title: e.title, reaction: e.reaction ?? "", source: e.source ?? "",
      shock: typeof e.shock === "number" ? Math.max(0, Math.min(1, e.shock)) : 0.5,
      tone: e.tone === "naik" || e.tone === "turun" ? e.tone : "campuran",
    })).sort((a, b) => a.date.localeCompare(b.date));
    if (!list.length) return NextResponse.json({ ok: true, source: "bawaan", events: EVENTS });
    return NextResponse.json({ ok: true, source: "repo", events: list }, { headers: { "cache-control": "public, s-maxage=600, stale-while-revalidate=1800" } });
  } catch {
    return NextResponse.json({ ok: true, source: "bawaan", events: EVENTS });
  }
}
