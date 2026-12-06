import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import Simulator from "@/components/Simulator";
import { Footer } from "@/components/Sections";

export const metadata: Metadata = { title: "Simulasi — Kalibra" };

export default function Page() {
  return (
    <main>
      <Nav />
      <Simulator />
      <Footer />
    </main>
  );
}
