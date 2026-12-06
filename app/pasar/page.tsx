import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import MarketReport from "@/components/MarketReport";
import { Footer } from "@/components/Sections";

export const metadata: Metadata = { title: "Laporan Pasar — Kalibra" };

export default function Page() {
  return (
    <main>
      <Nav />
      <MarketReport />
      <Footer />
    </main>
  );
}
