import { NextResponse } from "next/server";

// Data IKP ditulis oleh GitHub Actions ke data/ikp.json di repositori.
// Dibaca dari GitHub saat runtime, sehingga web tidak perlu dideploy ulang tiap pembaruan.
const REPO = process.env.IKP_REPO || "mochpanjias27/kalibra-web";
const BRANCH = process.env.IKP_BRANCH || "main";

export const revalidate = 600; // detik

type Counts = { pos: number; neu: number; neg: number };
type Day = Counts & { date: string; value: number; source: string; n?: number; bySource?: Record<string, Counts> };

async function load(): Promise<{ meta: Record<string, unknown>; days: Day[]; items: unknown[]; terms: unknown } | null> {
  const token = process.env.GITHUB_TOKEN; // perlu hanya bila repositori privat
  const url = process.env.IKP_DATA_URL
    || (token
      ? `https://api.github.com/repos/${REPO}/contents/data/ikp.json?ref=${BRANCH}`
      : `https://raw.githubusercontent.com/${REPO}/${BRANCH}/data/ikp.json`);
  const headers: Record<string, string> = token ? { authorization: `Bearer ${token}`, accept: "application/vnd.github.raw+json" } : {};
  const r = await fetch(url, { headers, next: { revalidate } });
  if (!r.ok) return null;
  const j = await r.json();
  if (!Array.isArray(j.days) || !j.days.length) return null;
  return {
    meta: j.meta ?? {},
    days: j.days.map((d: Day) => ({ date: d.date, value: d.value, source: d.source, n: d.n, pos: d.pos, neu: d.neu, neg: d.neg, bySource: d.bySource })),
    items: Array.isArray(j.items) ? j.items.slice(0, 300) : [],
    terms: j.terms ?? null,
  };
}

export async function GET() {
  try {
    const data = await load();
    if (!data) return NextResponse.json({ ok: false }, { status: 200 });
    return NextResponse.json({ ok: true, ...data }, { headers: { "cache-control": "public, s-maxage=600, stale-while-revalidate=1800" } });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
