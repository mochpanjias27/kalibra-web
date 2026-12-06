import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import SentimentReport from "@/components/SentimentReport";
import { Footer } from "@/components/Sections";

export const metadata: Metadata = { title: "Laporan Sentimen — Kalibra" };

export default function Page() {
  return (
    <main>
      <Nav />
      <SentimentReport />
      <Footer />
    </main>
  );
}
