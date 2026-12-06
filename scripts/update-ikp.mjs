#!/usr/bin/env node
// Pengumpul Indeks Ketidaktentuan Politik (IKP) — Tahap 1.
// Sumber: GDELT DOC 2.0 (berita berbahasa Indonesia) + RSS portal berita nasional.
// Sentimen: model bahasa Indonesia di Hugging Face (jika HF_TOKEN tersedia), selain itu leksikon sederhana.
// Keluaran: data/ikp.json — hanya angka agregat (tanpa judul, nama akun, atau isi unggahan).
//
// Jalankan: node scripts/update-ikp.mjs   (Node 18+; tanpa dependensi)

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const OUT = process.env.IKP_OUT || "data/ikp.json";
const HF_TOKEN = (process.env.HF_TOKEN || "").trim().replace(/^["']|["']$/g, "");
const HF_MODEL = process.env.HF_MODEL || "w11wo/indonesian-roberta-base-sentiment-classifier";
const HF_URLS = process.env.HF_URL
  ? [process.env.HF_URL]
  : [`https://router.huggingface.co/hf-inference/models/${HF_MODEL}`];
const LOCAL_MODEL = process.env.LOCAL_MODEL === "1"; // model dijalankan di runner (scripts/classify.py)
const PYTHON = process.env.PYTHON || "python3";
const MAX_DAYS = 400;
const MAX_ITEMS = 600; // judul terbaru yang disimpan untuk laporan
const EWMA_LAMBDA = 0.3;
const UA = "kalibra-ikp/1.0 (riset akademik Unpad; kontak via GitHub)";

const RSS_FEEDS = [
  "https://www.antaranews.com/rss/politik.xml",
  "https://www.antaranews.com/rss/ekonomi.xml",
  "https://rss.tempo.co/nasional",
  "https://rss.tempo.co/bisnis",
  "https://www.cnbcindonesia.com/news/rss",
  "https://www.cnbcindonesia.com/market/rss",
  "https://news.detik.com/berita/rss",
  "https://www.republika.co.id/rss/news/politik",
];

// Kata kunci relevansi politik-kebijakan (dipakai untuk menyaring RSS umum).
const POLITIK = [
  "presiden", "wapres", "wakil presiden", "menteri", "kabinet", "dpr", "mpr", "dpd", "parlemen", "partai",
  "pemilu", "pilkada", "kpu", "bawaslu", "politik", "pemerintah", "istana", "kebijakan", "regulasi", "undang-undang",
  "ruu", "perppu", "perpres", "apbn", "anggaran", "pajak", "subsidi", "bansos", "mbg", "makan bergizi", "danantara",
  "himbara", "kpk", "kejaksaan", "kejagung", "polri", "kapolri", "tni", "mahkamah", "mk", "demo", "unjuk rasa",
  "reshuffle", "korupsi", "tersangka", "gubernur", "bupati", "wali kota", "ojk", "bank indonesia", "bi rate",
];

// Leksikon cadangan (dipakai bila model HF tidak tersedia). Sengaja konservatif.
const NEG = [
  "krisis", "anjlok", "ambruk", "merosot", "melemah", "jatuh", "turun tajam", "gejolak", "ricuh", "rusuh", "demo",
  "unjuk rasa", "bentrok", "protes", "kecam", "kritik", "tolak", "menolak", "polemik", "kontroversi", "skandal",
  "korupsi", "suap", "tersangka", "ditangkap", "ditahan", "dicopot", "mundur", "mengundurkan diri", "pemakzulan",
  "keracunan", "gagal", "defisit", "inflasi", "phk", "boikot", "ancam", "ancaman", "darurat", "kisruh", "gaduh",
  "khawatir", "cemas", "panik", "ketidakpastian", "risiko", "tekanan", "rugi", "kerugian", "lengser", "mogok",
];
const POS = [
  "menguat", "naik", "melonjak", "rebound", "surplus", "tumbuh", "pertumbuhan", "stabil", "kondusif", "optimis",
  "optimisme", "sepakat", "kesepakatan", "dukung", "mendukung", "apresiasi", "berhasil", "sukses", "capai", "rekor",
  "membaik", "pulih", "pemulihan", "investasi masuk", "kepercayaan", "transparan", "tegas", "solusi", "damai",
];

// Leksikon politik untuk mengoreksi label "netral" dari model (dilatih dari ulasan, bukan berita).
// Dicocokkan per kata utuh, jadi "antikorupsi" tidak cocok dengan "korupsi" dan "demokrasi" tidak cocok dengan "demo".
const NEG_POL = [
  "tersangka", "ditangkap", "penangkapan", "ditahan", "penahanan", "didakwa", "dakwaan", "divonis", "kerusuhan", "rusuh",
  "ricuh", "bentrok", "bentrokan", "demo", "demonstrasi", "unjuk rasa", "mundur", "mengundurkan diri", "pengunduran diri",
  "dicopot", "pencopotan", "pemakzulan", "korupsi", "dikorupsi", "suap", "gratifikasi", "skandal", "diperkosa", "pemerkosaan",
  "pembunuhan", "dibunuh", "tewas", "keracunan", "krisis", "anjlok", "merosot", "melemah", "terpuruk", "ambruk", "defisit",
  "phk", "mogok", "protes", "kecam", "mengecam", "tolak", "menolak", "penolakan", "polemik", "kontroversi", "kisruh", "gaduh",
  "darurat", "perang", "konflik", "sanksi", "digugat", "gugatan", "ancam", "ancaman", "gagal", "bangkrut", "kerugian", "rugi",
  "pelanggaran", "dilaporkan", "penyelewengan", "penggelapan", "pungli", "kecurangan", "diperiksa", "penggeledahan", "digeledah",
];
const POS_POL = [
  "menguat", "penguatan rupiah", "melonjak", "surplus", "rekor", "pulih", "pemulihan", "kesepakatan", "sepakat", "damai",
  "berhasil", "sukses", "raih penghargaan", "penghargaan", "apresiasi", "investasi masuk", "naik peringkat", "dibebaskan",
];
const wordRe = (words) => new RegExp(`(^|[^a-z0-9])(${words.map((w) => w.replace(/ /g, "\\s+")).join("|")})(?=$|[^a-z0-9])`, "gi");
const NEG_RE = wordRe(NEG_POL), POS_RE = wordRe(POS_POL);
export function politicalCue(text) {
  const t = norm(text);
  const neg = [...t.matchAll(NEG_RE)].map((m) => m[2]);
  const pos = [...t.matchAll(POS_RE)].map((m) => m[2]);
  if (neg.length > pos.length) return { label: "negative", terms: neg };
  if (pos.length > neg.length) return { label: "positive", terms: pos };
  return null;
}

/** Hanya label netral yang dikoreksi; label positif/negatif dari model dibiarkan. */
export function applyPoliticalRules(items, labels) {
  let n = 0;
  const out = labels.map((l, i) => {
    if (l.label !== "neutral") return { ...l, rule: null, modelLabel: l.label };
    const cue = politicalCue(items[i].headline || items[i].title);
    if (!cue) return { ...l, rule: null, modelLabel: l.label };
    n++;
    return { label: cue.label, score: null, rule: cue.terms.slice(0, 3).join(", "), modelLabel: "neutral" };
  });
  return { labels: out, overrides: n };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wibDate = (d = new Date()) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10);
const hash = (s) => createHash("sha1").update(s).digest("hex").slice(0, 16);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sigmoid = (z) => 1 / (1 + Math.exp(-z));
const norm = (s) => s.toLowerCase().replace(/\s+/g, " ").trim();
// Artikel layanan/gaya hidup yang kebetulan memuat kata kunci politik.
const BUKAN = /^(cara|cek|link|daftar|jadwal|syarat|berapa|apa itu|kapan|simak|resep|tips|ini dia|lirik|prediksi skor)\b|marathon|maraton|wisata|kuliner|zodiak|sepak bola|liga |hiburan|selebritas|artis/i;
const isPolitikRaw = (t) => { const s = ` ${norm(t)} `; return POLITIK.some((k) => s.includes(` ${k} `) || s.includes(` ${k},`) || s.includes(`${k} `)); };
export const isPolitik = (t) => !BUKAN.test(norm(t)) && isPolitikRaw(t);

// Berita seremonial/advertorial: kegiatan rutin yang tidak membawa ketidakpastian. Tidak dihitung.
const SEREMONIAL = /\b(raih|meraih|terima|menerima|beri|memberi|serahkan|menyerahkan) (penghargaan|anugerah|award|apresiasi)|\bpenghargaan\b|\banugerah\b|\bperesmian\b|\bresmikan\b|\bmeresmikan\b|\bluncurkan\b|\bmeluncurkan\b|\bpeluncuran\b|\bexpo\b|\bfestival\b|\bpameran\b|\bbazar\b|\bagenda wisata\b|\bhut ke-?\d+|\bhari jadi\b|\bhjk[a-z]*\b|\bwisuda|\bsosialisasi\b|\bbimtek\b|\bsilaturahmi\b|\bhalal bihalal\b|\btanam (\d[\d.]* )?bibit\b|\bmangrove\b|\bjalan sehat\b|\bfun run\b|\blomba\b|\bhadirkan\b|\bgandeng\b|\bteken mou\b|\bmou\b|\bkunjungan kerja\b|\bkunker\b|\bpelantikan pengurus\b|\bsyukuran\b/i;
export const isSeremonial = (t) => SEREMONIAL.test(norm(t));

// Berita luar negeri: disimpan di laporan tetapi tidak dihitung dalam IKP Indonesia.
const ASING = /\b(as|amerika|trump|biden|gedung putih|pentagon|washington|china|tiongkok|beijing|xi jinping|rusia|putin|kremlin|ukraina|israel|gaza|palestina|iran|korea|korsel|korut|jepang|malaysia|singapura|thailand|filipina|vietnam|myanmar|australia|eropa|uni eropa|inggris|prancis|jerman|india|pakistan|turki|arab saudi|nato|taiwan|negara tetangga|tetangga ri)\b/i;
const DOMESTIK = /\b(indonesia|ri|nkri|prabowo|gibran|dpr|dprd|mpr|kpk|polri|tni|kejagung|kejaksaan|mk|ma|kpu|bawaslu|menteri|menkeu|mendag|kementerian|pemprov|pemkab|pemkot|gubernur|bupati|wali kota|jakarta|rupiah|ihsg|bei|bi rate|bank indonesia|ojk|danantara|apbn|apbd|papua|jawa|sumatera|kalimantan|sulawesi|bali|ntt|ntb|maluku|aceh)\b/i;
export const isAsing = (t) => { const s = norm(t); return /tetangga ri|negara tetangga/.test(s) || (ASING.test(s) && !DOMESTIK.test(s)); };

const errMsg = (e) => [e?.message, e?.cause?.code || e?.cause?.message].filter(Boolean).join(": ");

async function getOnce(url, json, timeout, fetchImpl) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetchImpl(url, { headers: { "user-agent": UA, accept: json ? "application/json" : "*/*" }, signal: ctl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    if (!json) return await r.text();
    const txt = await r.text();
    try { return JSON.parse(txt); } catch { throw new Error(`bukan JSON: ${txt.slice(0, 80)}`); }
  } finally {
    clearTimeout(t);
  }
}

/** Ambil URL dengan 3 percobaan; untuk GDELT juga mencoba http:// bila https gagal. */
async function get(url, { json = false, timeout = 30000, fetchImpl = fetch } = {}) {
  const urls = url.startsWith("https://api.gdeltproject.org") ? [url, url, url.replace("https://", "http://")] : [url, url];
  let last;
  for (const [i, u] of urls.entries()) {
    try { return await getOnce(u, json, timeout, fetchImpl); }
    catch (e) {
      last = e;
      // 429 = dibatasi GDELT; tunggu lebih lama sebelum mencoba lagi
      const wait = /429/.test(e.message) ? 20000 * (i + 1) : 3000 * (i + 1);
      if (i < urls.length - 1) await sleep(process.env.IKP_FAST ? 0 : wait);
    }
  }
  throw new Error(errMsg(last));
}

// ---------- Sumber 1: GDELT ----------
// GDELT mencocokkan kata kunci pada terjemahan bahasa Inggris, jadi kata kuncinya berbahasa Inggris.
const GDELT_Q = "(government OR president OR minister OR parliament OR policy OR corruption OR protest) sourcecountry:indonesia";
const gdeltUrl = (mode, extra) =>
  `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(GDELT_Q)}&mode=${mode}&format=json&${extra}`;

export async function fetchGdeltArticles(fetchImpl) {
  const j = await get(gdeltUrl("artlist", "maxrecords=250&timespan=1d&sort=datedesc"), { json: true, fetchImpl });
  return (j.articles || []).map((a) => ({
    id: hash(a.url || a.title), title: a.title || "", headline: a.title || "", url: a.url || "",
    source: a.domain || "gdelt", via: "gdelt",
    published: a.seendate ? `${a.seendate.slice(0, 4)}-${a.seendate.slice(4, 6)}-${a.seendate.slice(6, 8)}T${a.seendate.slice(9, 11)}:${a.seendate.slice(11, 13)}:00Z` : null,
  }));
}

/** Rangkaian harian tone dan volume GDELT untuk mengisi riwayat awal (proksi). */
export async function fetchGdeltTimeline(fetchImpl, timespan = "3months") {
  const tone = await get(gdeltUrl("timelinetone", `timespan=${timespan}`), { json: true, fetchImpl });
  await sleep(process.env.IKP_FAST ? 0 : 12000); // pedoman GDELT ±1 permintaan/5 detik; diberi jarak lebih
  const vol = await get(gdeltUrl("timelinevolraw", `timespan=${timespan}`), { json: true, fetchImpl });
  const toDay = (s) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  const daily = new Map();
  for (const p of tone.timeline?.[0]?.data || []) {
    const d = toDay(p.date); const e = daily.get(d) || { tone: [], vol: 0 }; e.tone.push(p.value); daily.set(d, e);
  }
  for (const p of vol.timeline?.[0]?.data || []) {
    const d = toDay(p.date); const e = daily.get(d) || { tone: [], vol: 0 }; e.vol += p.value; daily.set(d, e);
  }
  const nTone = tone.timeline?.[0]?.data?.length || 0, nVol = vol.timeline?.[0]?.data?.length || 0;
  if (!nTone) throw new Error(`timeline kosong (tone ${nTone}, volume ${nVol}; kunci: ${Object.keys(tone).join(",") || "-"})`);
  return [...daily.entries()]
    .filter(([, e]) => e.tone.length)
    .map(([date, e]) => ({ date, tone: e.tone.reduce((a, b) => a + b, 0) / e.tone.length, vol: e.vol }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// ---------- Sumber 2: RSS ----------
function parseRss(xml, source) {
  const items = [];
  const re = /<(item|entry)[\s>][\s\S]*?<\/\1>/gi;
  let m;
  while ((m = re.exec(xml))) {
    const block = m[0];
    const pick = (tag) => {
      const x = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
      return x ? x[1].replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").trim() : "";
    };
    const title = pick("title");
    const link = pick("link") || (block.match(/href="([^"]+)"/i) || [])[1] || title;
    const desc = pick("description") || pick("summary");
    const pub = pick("pubDate") || pick("published") || pick("updated") || pick("dc:date");
    const t = pub ? new Date(pub) : null;
    if (title) items.push({
      id: hash(link), title: desc ? `${title}. ${desc.slice(0, 200)}` : title, headline: title, url: /^https?:/.test(link) ? link : "",
      source, via: "rss", published: t && !isNaN(t) ? t.toISOString() : null,
    });
  }
  return items;
}

const SEREMONIAL_COUNT = {};
export async function fetchRss(fetchImpl) {
  const out = [];
  const stats = {};
  for (const url of RSS_FEEDS) {
    const source = new URL(url).hostname.replace(/^www\.|^rss\.|^news\./, "");
    try {
      const xml = await get(url, { fetchImpl });
      const all = parseRss(xml, source).filter((i) => isPolitik(i.title));
      const cer = all.filter((i) => isSeremonial(i.headline));
      SEREMONIAL_COUNT[source] = (SEREMONIAL_COUNT[source] || 0) + cer.length;
      const items = all.filter((i) => !isSeremonial(i.headline)).slice(0, 40);
      out.push(...items);
      stats[source] = (stats[source] || 0) + items.length;
    } catch (e) {
      stats[source] = stats[source] || 0;
      console.warn(`RSS gagal: ${url} (${errMsg(e)})`);
    }
  }
  return { items: out, stats };
}

// ---------- Sentimen ----------
function lexicon(text) {
  const s = ` ${norm(text)} `;
  let n = 0, p = 0;
  for (const w of NEG) if (s.includes(w)) n++;
  for (const w of POS) if (s.includes(w)) p++;
  if (n > p) return "negative";
  if (p > n) return "positive";
  return "neutral";
}

async function hfBatch(texts, fetchImpl = fetch, url = HF_URLS[0]) {
  const r = await fetchImpl(url, {
    method: "POST",
    headers: { authorization: `Bearer ${HF_TOKEN}`, "content-type": "application/json", "user-agent": UA },
    body: JSON.stringify({ inputs: texts, options: { wait_for_model: true } }),
  });
  if (!r.ok) throw new Error(`HF HTTP ${r.status} ${(await r.text()).slice(0, 120)}`);
  const j = await r.json();
  // Bentuk umum: [[{label,score},...], ...] atau [{label,score}, ...] untuk satu input
  const rows = Array.isArray(j[0]) ? j : texts.length === 1 ? [j] : j.map((x) => [x]);
  return rows.map((cands) => {
    const best = [...cands].sort((a, b) => b.score - a.score)[0];
    const l = String(best?.label || "").toLowerCase();
    const label = l.startsWith("neg") || l === "label_2" ? "negative" : l.startsWith("pos") || l === "label_0" ? "positive" : "neutral";
    return { label, score: Math.round((best?.score ?? 0) * 1000) / 1000 };
  });
}

const mapLabel = (raw) => {
  const l = String(raw || "").toLowerCase();
  return l.startsWith("neg") || l === "label_2" ? "negative" : l.startsWith("pos") || l === "label_0" ? "positive" : "neutral";
};

/** Jalankan model di mesin ini lewat Python (transformers, CPU). */
function localClassify(texts) {
  const script = join(dirname(fileURLToPath(import.meta.url)), "classify.py");
  const r = spawnSync(PYTHON, [script], { input: JSON.stringify(texts), encoding: "utf8", maxBuffer: 64 * 1024 * 1024, env: { ...process.env, HF_MODEL } });
  if (r.status !== 0) throw new Error((r.stderr || r.error?.message || `kode ${r.status}`).trim().split("\n").slice(-1)[0].slice(0, 200));
  const out = JSON.parse(r.stdout);
  if (out.length !== texts.length) throw new Error(`jumlah keluaran ${out.length} ≠ ${texts.length}`);
  return out.map((o) => ({ label: mapLabel(o.label), score: Math.round(o.score * 1000) / 1000 }));
}

export async function classify(items, fetchImpl) {
  if (!items.length) return { labels: [], method: LOCAL_MODEL ? `lokal:${HF_MODEL}` : HF_TOKEN ? `hf:${HF_MODEL}` : "leksikon", note: null };
  const lex = () => items.map((x) => ({ label: lexicon(x.title), score: null }));
  const errs = [];
  if (LOCAL_MODEL) {
    try {
      return { labels: localClassify(items.map((x) => x.title)), method: `lokal:${HF_MODEL}`, note: null };
    } catch (e) {
      errs.push(`model lokal: ${errMsg(e)}`);
    }
  }
  if (!HF_TOKEN) return { labels: lex(), method: "leksikon", note: errs.length ? errs.join(" | ") : "HF_TOKEN belum diatur" };
  for (const url of HF_URLS) {
    try {
      const labels = [];
      for (let i = 0; i < items.length; i += 16) {
        labels.push(...(await hfBatch(items.slice(i, i + 16).map((x) => x.title.slice(0, 480)), fetchImpl, url)));
      }
      return { labels, method: `hf:${HF_MODEL}`, note: null };
    } catch (e) {
      errs.push(`${new URL(url).hostname}: ${errMsg(e)}`);
    }
  }
  console.warn(`Model HF gagal (${errs.join(" | ")}); memakai leksikon.`);
  return { labels: lex(), method: "leksikon", note: `model HF gagal (${errs.join(" | ")})` };
}

// ---------- Istilah dominan ----------
const STOP = new Set(`yang dan di ke dari untuk dengan pada dalam ini itu akan tidak juga atau karena oleh sebagai lebih
bisa ada telah sudah masih saat agar bagi para kata usai jadi jika hingga serta namun soal soal baru buat terus antara
tak tapi pun lagi hari kini sejak setelah kepada tentang menjadi dapat harus tersebut bakal minta sebut ungkap ujar
begini begitu mana apa siapa kenapa mengapa bagaimana bila belum hanya sangat banyak beberapa semua tiap per vs
the of to in for on and is are video foto berita terkini update simak cek begini daftar resmi bilang buka
eks terkait mau warga dorong pastikan minta beri kasih jelang usai sebut nilai respons tanggapi soroti
ungkap tegaskan klaim imbau sampaikan kembali tahun bulan pekan kali sejumlah pihak ribu juta miliar triliun`.split(/\s+/));

export function topTerms(items, k = 12) {
  const out = { negative: {}, neutral: {}, positive: {} };
  for (const it of items) {
    const grams = new Set();
    for (const seg of norm(it.headline).split(/[,.:;!?|"“”'‘’()–—]| - /)) {
      const words = seg.replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w));
      words.forEach((w, i) => { grams.add(w); if (i) grams.add(`${words[i - 1]} ${w}`); });
    }
    const bucket = out[it.label] || out.neutral;
    for (const g of grams) bucket[g] = (bucket[g] || 0) + 1;
  }
  const pick = (m) => {
    const arr = Object.entries(m).filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length);
    const res = [];
    for (const [w, c] of arr) {
      // lewati kata tunggal yang sudah tercakup bigram dengan hitungan sama
      if (!w.includes(" ") && res.some(([b, bc]) => b.includes(" ") && b.split(" ").includes(w) && bc === c)) continue;
      res.push([w, c]);
      if (res.length >= k) break;
    }
    return res;
  };
  return { negative: pick(out.negative), neutral: pick(out.neutral), positive: pick(out.positive) };
}

// ---------- IKP relatif ----------
// IKP = 50 + 12·(0,7·z_neg + 0,3·z_vol), dibatasi 0–100, lalu dihaluskan EWMA.
// z dihitung terhadap acuan = hari-hari live sebelumnya (maks. 90 hari). Selama acuan masih
// sedikit, acuan dicampur dengan nilai awal (prior) berbobot PRIOR_DAYS hari semu.
export const PRIOR = { pNegMean: 0.15, pNegSd: 0.06 }; // asumsi awal; tergantikan data setelah beberapa minggu
const PRIOR_DAYS = 7;
const MIN_VOL_DAYS = 14;
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / Math.max(1, a.length - 1)); };

export function relativeIkp(day, baseline) {
  const n = day.pos + day.neu + day.neg;
  if (!n) return null;
  const pNeg = day.neg / n;
  const obs = baseline.map((d) => d.neg / (d.pos + d.neu + d.neg));
  const k = obs.length;
  const mu = (k * (k ? mean(obs) : 0) + PRIOR_DAYS * PRIOR.pNegMean) / (k + PRIOR_DAYS);
  const sig = k >= 3 ? Math.sqrt((k * sd(obs) ** 2 + PRIOR_DAYS * PRIOR.pNegSd ** 2) / (k + PRIOR_DAYS)) : PRIOR.pNegSd;
  const zNeg = (pNeg - mu) / Math.max(sig, 0.02);
  let zVol = 0;
  if (k >= MIN_VOL_DAYS) {
    const lv = baseline.map((d) => Math.log(1 + d.pos + d.neu + d.neg));
    zVol = (Math.log(1 + (day.nFull ?? n)) - mean(lv)) / Math.max(sd(lv), 0.05);
  }
  const wNeg = k >= MIN_VOL_DAYS ? 0.7 : 1, wVol = 1 - wNeg;
  return { value: clamp(50 + 12 * (wNeg * zNeg + wVol * zVol), 0, 100), pNeg, mu, sig, zNeg, zVol, baselineDays: k };
}

// ---------- IKP (lama, untuk referensi) ----------
/** IKP mentah 0–100 dari komposisi sentimen dan volume relatif. */
export function ikpFromCounts({ pos, neu, neg }, volZ) {
  const n = pos + neu + neg;
  if (!n) return null;
  const pNeg = neg / n;
  const pol = pos + neg ? (4 * pos * neg) / (pos + neg) ** 2 : 0; // 1 = terbelah rata, 0 = searah
  return clamp(100 * (0.55 * Math.min(1, pNeg / 0.6) + 0.2 * pol + 0.25 * sigmoid(volZ)), 0, 100);
}

function zLast(values, x) {
  if (values.length < 5) return 0;
  const m = values.reduce((a, b) => a + b, 0) / values.length;
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - m) ** 2, 0) / values.length) || 1;
  return (x - m) / sd;
}

function proxyFromTimeline(tl) {
  const tones = tl.map((d) => d.tone), vols = tl.map((d) => d.vol);
  return tl.map((d) => ({
    date: d.date,
    raw: Math.round(clamp(50 + 12 * (0.7 * -zLast(tones, d.tone) + 0.3 * zLast(vols, d.vol)), 2, 98) * 10) / 10, // skala sama dengan IKP relatif: tone lebih negatif → naik
    n: 0, pos: 0, neu: 0, neg: 0, source: "proksi-gdelt",
  }));
}

function smooth(days) {
  let s = null;
  for (const d of days) {
    s = s === null ? d.raw : EWMA_LAMBDA * d.raw + (1 - EWMA_LAMBDA) * s;
    d.value = Math.round(s * 10) / 10;
  }
  return days;
}

export async function run({ fetchImpl = fetch, now = new Date() } = {}) {
  let state = { days: [], today: { date: "", seen: [] } };
  try { state = JSON.parse(await readFile(OUT, "utf8")); } catch { /* file baru */ }
  state.days ||= [];
  const today = wibDate(now);
  const notes = [];

  // 1) Isi riwayat awal dari GDELT bila riwayat masih pendek.
  const lastTry = state.gdeltBackfillAt ? new Date(state.gdeltBackfillAt).getTime() : 0;
  if (state.days.length < 30 && now.getTime() - lastTry > 6 * 3600e3) {
    state.gdeltBackfillAt = now.toISOString(); // dibatasi tiap 6 jam agar tidak memicu 429 GDELT
    try {
      const tl = await fetchGdeltTimeline(fetchImpl);
      const have = new Set(state.days.map((d) => d.date));
      const add = proxyFromTimeline(tl).filter((d) => !have.has(d.date) && d.date < today);
      state.days.push(...add);
      notes.push(`riwayat awal: ${add.length} hari proksi GDELT (dari ${tl.length} hari timeline)`);
      await sleep(process.env.IKP_FAST ? 0 : 12000);
    } catch (e) {
      notes.push(`riwayat GDELT gagal (${errMsg(e)})`);
    }
  }

  // 2) Kumpulkan berita terbaru.
  let items = [];
  const sources = {};
  try {
    const g = (await fetchGdeltArticles(fetchImpl)).filter((i) => !isSeremonial(i.headline));
    items.push(...g); sources["gdelt"] = g.length;
  } catch (e) { notes.push(`GDELT gagal (${errMsg(e)})`); sources["gdelt"] = 0; }
  const rss = await fetchRss(fetchImpl);
  items.push(...rss.items); Object.assign(sources, rss.stats);

  // 3) Buang duplikat dan yang sudah dihitung hari ini.
  if (state.today?.date !== today) state.today = { date: today, seen: [] };
  const SCHEMA = 5; // naikkan bila aturan penyaringan/penghitungan berubah
  if (!Array.isArray(state.items) || state.schema !== SCHEMA) {
    // Migrasi: hitung ulang hari ini dengan aturan terbaru agar laporan konsisten.
    state.items = (state.items || []).filter((x) => x.date !== today);
    state.schema = SCHEMA;
    state.today.seen = [];
    const t = state.days.find((d) => d.date === today);
    if (t && t.source === "live") Object.assign(t, { n: 0, pos: 0, neu: 0, neg: 0, foreign: 0, bySource: {} });
    notes.push(`migrasi skema ${SCHEMA}: berita hari ini dihitung ulang`);
  }
  const seen = new Set(state.today.seen);
  const uniq = new Map();
  for (const it of items) if (!seen.has(it.id) && !uniq.has(it.id)) uniq.set(it.id, it);
  const fresh = [...uniq.values()];

  // 4) Klasifikasi sentimen.
  const cls = await classify(fresh, fetchImpl);
  const { note } = cls;
  let labels = cls.labels, overrides = 0;
  if (/^(lokal|hf):/.test(cls.method)) ({ labels, overrides } = applyPoliticalRules(fresh, labels));
  // tanpa berita baru, metode tidak teruji pada run ini: pertahankan metode run sebelumnya
  const method = fresh.length ? (/^(lokal|hf):/.test(cls.method) ? `${cls.method}+leksikon-politik` : cls.method) : (state.meta?.method || cls.method);
  if (note) notes.push(note);
  let entry = state.days.find((d) => d.date === today);
  if (!entry) { entry = { date: today, raw: 0, n: 0, pos: 0, neu: 0, neg: 0, source: "live" }; state.days.push(entry); }
  if (entry.source !== "live") Object.assign(entry, { n: 0, pos: 0, neu: 0, neg: 0, source: "live" });
  entry.bySource ||= {};
  const key = (l) => (l === "negative" ? "neg" : l === "positive" ? "pos" : "neu");
  const scope = fresh.map((it) => (isAsing(it.headline) ? "luar" : "dalam"));
  entry.foreign = entry.foreign || 0;
  labels.forEach(({ label }, i) => {
    if (scope[i] === "luar") { entry.foreign++; return; } // disimpan untuk laporan, tidak masuk IKP
    entry[key(label)]++; entry.n++;
    const src = (entry.bySource[fresh[i].source] ||= { pos: 0, neu: 0, neg: 0 });
    src[key(label)]++;
  });
  const runAt = now.toISOString();
  state.items.unshift(...fresh.map((it, i) => ({
    id: it.id, date: today, headline: it.headline.slice(0, 220), url: it.url, source: it.source, via: it.via,
    published: it.published, collected: runAt, label: labels[i].label, score: labels[i].score,
    rule: labels[i].rule ?? null, modelLabel: labels[i].modelLabel ?? null, scope: scope[i],
  })));
  state.items = state.items.slice(0, MAX_ITEMS);
  state.terms = topTerms(state.items.filter((x) => x.scope !== "luar" && x.date >= wibDate(new Date(now.getTime() - 2 * 864e5))));
  fresh.forEach((it) => seen.add(it.id));
  state.today.seen = [...seen].slice(-5000);

  // 5) Hitung IKP harian dan haluskan.
  state.days.sort((a, b) => a.date.localeCompare(b.date));
  // Volume hari berjalan belum lengkap: diperkirakan sebanding dengan bagian hari yang sudah lewat (WIB).
  const wibNow = new Date(now.getTime() + 7 * 3600e3);
  const frac = Math.max(0.25, (wibNow.getUTCHours() * 60 + wibNow.getUTCMinutes()) / 1440);
  let rel = null;
  for (const d of state.days) {
    if (d.source !== "live" || !(d.pos + d.neu + d.neg)) continue;
    const base = state.days.filter((b) => b.source === "live" && b.date < d.date && (b.pos + b.neu + b.neg) > 0).slice(-90);
    const r = relativeIkp({ ...d, nFull: d.date === today ? Math.round(d.n / frac) : d.n }, base);
    if (r) { d.raw = Math.round(r.value * 10) / 10; if (d.date === today) rel = r; }
  }
  if (!rel && state.days.length > 1 && entry.raw === 0) entry.raw = state.days[state.days.length - 2].raw;
  state.days = smooth(state.days.filter((d) => d.raw > 0 || d.n > 0)).slice(-MAX_DAYS);

  const last = state.days[state.days.length - 1];
  state.meta = {
    updatedAt: now.toISOString(),
    latest: last?.value ?? null,
    latestDate: last?.date ?? null,
    articlesToday: entry.n,
    newThisRun: fresh.length,
    ruleOverridesThisRun: overrides,
    ruleOverridesToday: state.items.filter((x) => x.date === today && x.rule).length,
    method,
    sources,
    liveDays: state.days.filter((d) => d.source === "live").length,
    proxyDays: state.days.filter((d) => d.source === "proksi-gdelt").length,
    formula: "IKP = 50 + 12·(0,7·z_neg + 0,3·z_volume), 0–100, EWMA λ=0,3; 50 = normal terhadap acuan",
    relative: rel && {
      pNeg: Math.round(rel.pNeg * 1000) / 1000, baselineMean: Math.round(rel.mu * 1000) / 1000, baselineSd: Math.round(rel.sig * 1000) / 1000,
      zNeg: Math.round(rel.zNeg * 100) / 100, zVol: Math.round(rel.zVol * 100) / 100, baselineDays: rel.baselineDays,
      priorWeight: Math.round((PRIOR_DAYS / (rel.baselineDays + PRIOR_DAYS)) * 100) / 100, prior: PRIOR,
    },
    foreignToday: entry.foreign || 0,
    ceremonialSkipped: SEREMONIAL_COUNT,
    notes,
  };
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(state, null, 1) + "\n");
  console.log(`IKP ${state.meta.latest} (${today}) · ${fresh.length} berita baru · metode ${method}`);
  if (notes.length) console.log("Catatan:", notes.join("; "));
  return state;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  run().catch((e) => { console.error(e); process.exit(1); });
}
