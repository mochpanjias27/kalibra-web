import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kalibra — Portofolio Robust yang Peka Sentimen Politik",
  description:
    "Prototipe platform pendukung keputusan: optimisasi portofolio robust CVaR dengan ketidaktentuan risiko pasar yang dikalibrasi sentimen publik terhadap politik di Indonesia.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
