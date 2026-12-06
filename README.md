# Kalibra — prototipe platform pendukung keputusan

Prototipe web untuk riset RKDN A.2 EQUITY-WCU (Unpad · Undip · UB):
optimisasi portofolio robust CVaR (bola Wasserstein) dengan radius ketidaktentuan
yang dikalibrasi oleh Indeks Ketidaktentuan Politik (IKP).

> Prototipe edukasi dan simulasi, **bukan nasihat investasi**. Parameter aset, skenario,
> dan IKP pada versi ini **sintetis/ilustratif**.

## Isi
- `/` — landing page dengan motion (reveal per kata, coretan animasi, kartu akordeon berputar, gradien bergerak).
- `/simulasi` — simulator interaktif: input dana, horizon, target, profil risiko, instrumen, skenario IKP.
- `lib/model.ts` — mesin model, berjalan di peramban:
  - IKP sintetis dan proyeksi NSFD model S–P–N–R;
  - skenario return yang bergantung IKP;
  - LP robust CVaR (javascript-lp-solver);
  - proyeksi kekayaan Monte Carlo.
- `lib/data.ts` — parameter aset ilustratif, profil risiko, peristiwa politik (Tabel 1.1 proposal).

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
- Langkah berikutnya untuk versi riset:
  - ganti `lib/data.ts` dengan data BEI, DJPPR dan Bank Indonesia;
  - ganti `buildIkp()` dengan IKP hasil IndoBERT, misalnya disajikan lewat API Route atau file JSON.
