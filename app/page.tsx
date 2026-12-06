import { Nav } from "@/components/Nav";
import { Hero } from "@/components/Hero";
import { FeatureCards } from "@/components/FeatureCards";
import { EventsSection, Footer, HowItWorks, Methodology } from "@/components/Sections";

export default function Home() {
  return (
    <main>
      <Nav />
      <Hero />
      <FeatureCards />
      <HowItWorks />
      <EventsSection />
      <Methodology />
      <Footer />
    </main>
  );
}
