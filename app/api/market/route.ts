import { NextResponse } from "next/server";
import { fetchRepoJson } from "@/lib/repoData";

// Riwayat harian dari data/market.json (ditulis GitHub Actions tiap 30 menit),
// lalu harga terkini diperbarui langsung dari Yahoo Finance (cache 5 menit).
export const revalidate = 300;
// Jangan simpan respons rute di cache ISR: sebelumnya respons lama (11 Des 2026) terus disajikan
// karena regenerasi di latar belakang tidak berjalan. Data repo tetap di-cache 5 menit lewat fetch.
export const dynamic = "force-dynamic";

type Inst = {
  name: string; desc: string; unit: string; decimals: number; inverse?: boolean; source: string | null;
  last: number; prevClose: number | null; change: number | null; changePct: number | null; asOf: string | null;
  daily: [string, number][]; intraday: [string, number][]; stale?: boolean; live?: boolean;
};
type Market = { updatedAt: string; instruments: Record<string, Inst>; notes?: string[] };

const YAHOO: Record<string, string> = { ihsg: "^JKSE", lq45: "^JKLQ45", usdidr: "IDR=X", emas: "GC=F" };

async function liveQuote(symbol: string) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 4000);
  try {
    const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=5m`, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; kalibra/1.0)" }, signal: ctl.signal, next: { revalidate },
    });
    if (!r.ok) return null;
    const res = (await r.json())?.chart?.result?.[0];
    if (!res?.meta?.regularMarketPrice) return null;
    const ts: number[] = res.timestamp || [];
    const cl: (number | null)[] = res.indicators?.quote?.[0]?.close || [];
    const intraday = ts.map((s, i) => [new Date(s * 1000).toISOString(), cl[i]] as [string, number | null]).filter((p): p is [string, number] => typeof p[1] === "number");
    return { last: res.meta.regularMarketPrice as number, prev: (res.meta.chartPreviousClose ?? res.meta.previousClose ?? null) as number | null, asOf: new Date(res.meta.regularMarketTime * 1000).toISOString(), intraday };
  } catch { return null; } finally { clearTimeout(t); }
}

export async function GET() {
  try {
    const data = await fetchRepoJson<Market>("market.json", revalidate, process.env.MARKET_DATA_URL);
    if (!data?.instruments || !Object.keys(data.instruments).length) return NextResponse.json({ ok: false });
    // Koreksi data lama: hitung ulang perubahan harian dari dua penutupan terakhir bila tidak masuk akal.
    for (const inst of Object.values(data.instruments)) {
      const d = inst.daily;
      if (d?.length > 1 && (inst.changePct === null || Math.abs(inst.changePct) > 15)) {
        inst.prevClose = d[d.length - 2][1]; inst.change = inst.last - inst.prevClose; inst.changePct = (inst.last / inst.prevClose - 1) * 100;
      }
    }
    await Promise.all(Object.entries(data.instruments).map(async ([id, inst]) => {
      if (!YAHOO[id] || process.env.MARKET_LIVE === "0") return;
      const q = await liveQuote(YAHOO[id]);
      if (!q) return;
      inst.last = q.last;
      if (q.prev) { inst.prevClose = q.prev; inst.change = q.last - q.prev; inst.changePct = (q.last / q.prev - 1) * 100; }
      inst.asOf = q.asOf;
      if (q.intraday.length) inst.intraday = q.intraday;
      inst.live = true;
    }));
    return NextResponse.json({ ok: true, ...data }, { headers: { "cache-control": "public, max-age=0, s-maxage=120, stale-while-revalidate=60" } });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
