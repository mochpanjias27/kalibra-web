# Kalibra — prototipe platform pendukung keputusan

Prototipe web untuk riset RKDN A.2 EQUITY-WCU (Unpad · Undip · UB):
optimisasi portofolio robust CVaR (bola Wasserstein) dengan radius ketidaktentuan
yang dikalibrasi oleh Indeks Ketidaktentuan Politik (IKP).

> Prototipe edukasi dan simulasi, **bukan nasihat investasi**. Parameter aset dan skenario
> masih **ilustratif**. IKP dihitung dari berita publik bila pengumpul data aktif, dan memakai seri ilustratif bila belum.

## Isi
- `/` — landing page dengan motion (reveal per kata, coretan animasi, kartu akordeon berputar, gradien bergerak).
- `/simulasi` — simulator interaktif: input dana, horizon, target, profil risiko, instrumen, skenario IKP.
- `lib/model.ts` — mesin model, berjalan di peramban:
  - IKP sintetis dan proyeksi NSFD model S–P–N–R;
  - skenario return yang bergantung IKP;
  - LP robust CVaR (javascript-lp-solver);
  - proyeksi kekayaan Monte Carlo.
- `lib/data.ts` — parameter aset ilustratif, profil risiko, peristiwa politik (Tabel 1.1 proposal).

## IKP live (Tahap 1)

Indeks Ketidaktentuan Politik dihitung otomatis dari berita publik setiap 30 menit.

```
GitHub Actions (tiap 30 menit)
  └─ scripts/update-ikp.mjs
       ├─ GDELT DOC 2.0: berita berbahasa Indonesia dari media Indonesia
       ├─ RSS: Antara, Tempo, CNBC Indonesia, Detik, Republika (disaring kata kunci politik)
       ├─ sentimen: model Hugging Face (bila HF_TOKEN ada), selain itu leksikon cadangan
       └─ menulis data/ikp.json, lalu commit ke repo
Web (Vercel)
  └─ /api/ikp membaca data/ikp.json dari GitHub (cache 10 menit)
       └─ simulator dan landing memakai IKP live; bila gagal, kembali ke data ilustratif
```

Rumus: IKP = 100·[0,55·min(1, p_neg/0,6) + 0,2·polarisasi + 0,25·σ(z_volume)], dihaluskan EWMA λ = 0,3.
- polarisasi = 4·pos·neg/(pos+neg)²;
- z_volume = volume berita hari ini dibandingkan hari-hari sebelumnya.

Pada jalan pertama, 90 hari terakhir diisi **proksi** dari tone dan volume GDELT, supaya grafik dan proyeksi NSFD langsung punya riwayat. Hari-hari itu ditandai `source: "proksi-gdelt"`, dan hari-hari berikutnya ditandai `source: "live"`.

Yang disimpan hanya angka agregat per hari: jumlah berita positif, netral, dan negatif. Judul, nama akun, dan isi berita tidak disimpan.

### Aktivasi (sekali saja)
1. **Izin tulis Actions:** buka Settings → Actions → General → Workflow permissions, lalu pilih **Read and write permissions**.
2. **Token Hugging Face (disarankan):** buat token *read* di huggingface.co/settings/tokens. Simpan di Settings → Secrets and variables → Actions → **New repository secret** dengan nama `HF_TOKEN`. Tanpa token, sentimen memakai leksikon cadangan yang lebih kasar.
3. **Jalankan pertama kali:** buka tab Actions → **Perbarui IKP** → **Run workflow**. Setelah itu workflow berjalan otomatis tiap 30 menit.
4. **Repositori privat:** tambahkan environment variable `GITHUB_TOKEN` di Vercel, berupa fine-grained token dengan akses baca *Contents* repo ini. Repositori publik tidak memerlukannya.

`vercel.json` mengatur agar commit yang hanya mengubah `data/` tidak memicu build ulang di Vercel.

Variabel opsional:
- `HF_MODEL`: default `w11wo/indonesian-roberta-base-sentiment-classifier`.
- `IKP_DATA_URL`, `IKP_REPO`, `IKP_BRANCH`.

## Menambah peristiwa politik

Daftar peristiwa ada di `data/events.json` dan dipakai di empat tempat: linimasa di beranda, penanda di grafik IKP, grafik Laporan Pasar, dan tabel reaksi pasar. Cara mengeditnya langsung di GitHub:
1. Buka file `data/events.json`, lalu klik ikon pensil (Edit).
2. Tambahkan satu objek di dalam `events`. Urutan tidak masalah, karena web mengurutkan sendiri menurut tanggal. Contoh:
   ```json
   { "date": "2026-12-11", "title": "…", "reaction": "IHSG …; rupiah …", "source": "…", "shock": 0.45, "tone": "campuran" }
   ```
   - `tone` adalah arah reaksi pasar: `naik`, `turun`, atau `campuran`.
   - `shock` adalah perkiraan besar guncangan, 0–1.
3. Klik **Commit changes**. Perubahan tampil di web dalam ±10 menit tanpa deploy ulang.

Pastikan format JSON tetap valid: ada koma di antara objek dan tidak ada koma setelah objek terakhir. Kalau file rusak, web memakai salinan bawaan di `lib/data.ts`.

## Menjalankan lokal
```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```
Butuh Node.js 18.17+ (disarankan 20).

## Deploy ke Vercel
1. Buat repositori GitHub baru, lalu push folder ini:
   ```bash
   git init && git add . && git commit -m "Kalibra prototype"
   git branch -M main
   git remote add origin https://github.com/<akun>/kalibra.git
   git push -u origin main
   ```
2. Buka vercel.com → **Add New… → Project** → impor repositori tadi.
3. Framework terdeteksi otomatis sebagai **Next.js**. Tidak perlu environment variable. Klik **Deploy**.

Cara lain tanpa GitHub: `npm i -g vercel` lalu jalankan `vercel` di folder ini.

## Catatan model
- Radius: ε = ε₀(1 + γ·IKP̂/100), dengan ε₀ = 0,002 dan γ = 2; IKP̂ adalah proyeksi NSFD 5 hari.
- Metrik Wasserstein ℓ1, sehingga norma dual ℓ∞ = bobot maksimum. Suku robust (ε/α)·max wᵢ ditulis linear lewat variabel m ≥ wᵢ.
- Tahap 2:
  - tambah media sosial (X, YouTube) dengan filter bot;
  - ganti model dengan IndoBERT hasil fine-tuning tim riset;
  - ganti `lib/data.ts` dengan data pasar BEI, DJPPR, dan Bank Indonesia.
