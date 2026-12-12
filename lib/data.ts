// Data dasar prototipe. Parameter aset bersifat ILUSTRATIF (bukan estimasi resmi);
// versi riset menggantinya dengan data historis BEI, DJPPR, dan Bank Indonesia.

export type AssetGroup = "kas" | "obligasi" | "saham" | "lindung";

export interface Asset {
  id: string;
  name: string;
  short: string;
  group: AssetGroup;
  mu: number; // return harapan tahunan
  sigma: number; // volatilitas tahunan
  beta: number; // sensitivitas volatilitas terhadap ketidaktentuan politik (0–1)
  color: string;
  note: string;
}

export const ASSETS: Asset[] = [
  { id: "rdpu", name: "Reksa Dana Pasar Uang", short: "Pasar Uang", group: "kas", mu: 0.045, sigma: 0.006, beta: 0.0, color: "#cfd8c4", note: "Likuid, fluktuasi sangat rendah" },
  { id: "sbn", name: "SBN Ritel / Obligasi Negara", short: "SBN", group: "obligasi", mu: 0.066, sigma: 0.045, beta: 0.5, color: "#a9c98c", note: "Peka terhadap yield dan kredibilitas fiskal" },
  { id: "rdpt", name: "Reksa Dana Pendapatan Tetap", short: "RD Pend. Tetap", group: "obligasi", mu: 0.061, sigma: 0.04, beta: 0.45, color: "#7fae5a", note: "Portofolio obligasi terkelola" },
  { id: "bank", name: "Saham Perbankan", short: "Saham Bank", group: "saham", mu: 0.115, sigma: 0.25, beta: 1.0, color: "#e8893a", note: "Paling peka kebijakan fiskal dan Himbara" },
  { id: "kons", name: "Saham Konsumer", short: "Saham Konsumer", group: "saham", mu: 0.09, sigma: 0.2, beta: 0.6, color: "#f1a75a", note: "Defensif, terkait daya beli" },
  { id: "enr", name: "Saham Energi & Tambang", short: "Saham Energi", group: "saham", mu: 0.125, sigma: 0.32, beta: 0.8, color: "#c96f2d", note: "Siklikal, ikut harga komoditas" },
  { id: "emas", name: "Emas", short: "Emas", group: "lindung", mu: 0.08, sigma: 0.15, beta: 0.15, color: "#d9b8ab", note: "Lindung nilai saat gejolak" },
  { id: "usd", name: "Tabungan / Deposito Valas (USD)", short: "Valas USD", group: "lindung", mu: 0.03, sigma: 0.08, beta: 0.7, color: "#b98d7e", note: "Menguat saat rupiah tertekan" },
];

// Korelasi ilustratif (urutan sama dengan ASSETS)
export const CORR: number[][] = [
  [1.0, 0.1, 0.1, 0.0, 0.0, 0.0, 0.0, 0.0],
  [0.1, 1.0, 0.85, 0.35, 0.3, 0.2, 0.05, -0.3],
  [0.1, 0.85, 1.0, 0.3, 0.28, 0.18, 0.05, -0.25],
  [0.0, 0.35, 0.3, 1.0, 0.65, 0.55, -0.1, -0.45],
  [0.0, 0.3, 0.28, 0.65, 1.0, 0.5, -0.05, -0.35],
  [0.0, 0.2, 0.18, 0.55, 0.5, 1.0, 0.1, -0.25],
  [0.0, 0.05, 0.05, -0.1, -0.05, 0.1, 1.0, 0.35],
  [0.0, -0.3, -0.25, -0.45, -0.35, -0.25, 0.35, 1.0],
];

export interface PoliticalEvent {
  date: string; // ISO
  title: string;
  reaction: string;
  source: string;
  shock: number; // besar guncangan ketidaktentuan (ilustratif, 0–1)
  tone: "naik" | "turun" | "campuran";
}

// Peristiwa sesuai Tabel 1.1 proposal; reaksi pasar dari pemberitaan (lihat sumber).
export const EVENTS: PoliticalEvent[] = [
  { date: "2025-09-08", title: "Pergantian Menkeu Sri Mulyani → Purbaya", reaction: "IHSG −1,28% (8/9), −1,78% ke 7.628 (9/9); rupiah melemah", source: "Bisnis.com; Warta Ekonomi", shock: 0.75, tone: "turun" },
  { date: "2025-09-12", title: "Penempatan dana Rp200 T di bank Himbara", reaction: "IHSG +1,37% ke 7.854; saham bank BUMN melemah 15/9 setelah isu Kopdes", source: "Kontan; Katadata", shock: 0.35, tone: "campuran" },
  { date: "2026-01-28", title: "MSCI bekukan perubahan indeks; pimpinan BEI & OJK mundur", reaction: "IHSG −7,35% ke 8.320,55; trading halt dua hari", source: "Okezone; CNN Indonesia", shock: 1.0, tone: "turun" },
  { date: "2026-02-15", title: "Sentimen negatif program MBG dan kekhawatiran defisit", reaction: "Sentimen negatif 89,7% di X; sorotan Moody's & S&P", source: "GoodStats; Bisnis.com", shock: 0.45, tone: "turun" },
  { date: "2026-09-14", title: "Purbaya dicopot, Suahasil Nazara dilantik Menkeu", reaction: "IHSG −2,56% intraday, ditutup −0,10% di 6.534,69", source: "Katadata", shock: 0.6, tone: "campuran" },
  { date: "2026-11-03", title: "Eks-Kapolri Listyo Sigit tersangka penyadapan ilegal", reaction: "IHSG −3,78%; rupiah ±Rp18.135/US$", source: "CNBC Indonesia; Kontan", shock: 0.9, tone: "turun" },
  { date: "2026-11-12", title: "Wapres Gibran Rakabuming Raka mengundurkan diri", reaction: "IHSG +2,66% ke 5.250,90; rupiah melemah tajam", source: "Kabar Bursa; RMOL", shock: 0.55, tone: "naik" },
  { date: "2026-11-23", title: "Prabowo ajukan Amran Sulaiman dan Sugiono sebagai cawapres pengganti Gibran", reaction: "IHSG +1,35% ke 5.215,85; rupiah menguat ke Rp18.203/US$", source: "KabarBursa; Ajaib", shock: 0.4, tone: "naik" },
  { date: "2026-12-11", title: "MPR pilih dan lantik Andi Amran Sulaiman sebagai Wapres ke-15", reaction: "Dipilih secara musyawarah mufakat dan dilantik Jumat sore setelah bursa tutup; reaksi pasar terlihat pada perdagangan Senin 14/12", source: "detikcom; Kontan; ANTARA", shock: 0.45, tone: "campuran" },
];

export type RiskProfile = "konservatif" | "moderat" | "agresif";

export const PROFILES: Record<RiskProfile, { label: string; desc: string; equityCap: number; assetCap: number; alpha: number }> = {
  konservatif: { label: "Konservatif", desc: "Menjaga modal, toleransi kerugian rendah", equityCap: 0.25, assetCap: 0.6, alpha: 0.05 },
  moderat: { label: "Moderat", desc: "Seimbang antara pertumbuhan dan stabilitas", equityCap: 0.55, assetCap: 0.5, alpha: 0.05 },
  agresif: { label: "Agresif", desc: "Mengejar pertumbuhan, siap berfluktuasi", equityCap: 0.85, assetCap: 0.45, alpha: 0.1 },
};
