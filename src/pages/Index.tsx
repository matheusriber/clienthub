import Navbar from "@/components/landing/Navbar";
import HeroSection from "@/components/landing/HeroSection";
import FeaturesSection from "@/components/landing/FeaturesSection";
import MetricsSection from "@/components/landing/MetricsSection";
import VisualBreakSection from "@/components/landing/VisualBreakSection";
import ShowcaseSection from "@/components/landing/ShowcaseSection";
import TestimonialsSection from "@/components/landing/TestimonialsSection";
import CTASection from "@/components/landing/CTASection";
import Footer from "@/components/landing/Footer";
import { AutomationsSection, OmnichannelSection, AISection } from "@/components/landing/EditorialSections";

const Index = () => {
  return (
    <div className="theme-cream min-h-screen overflow-x-hidden bg-background text-foreground">
      <Navbar />
      <HeroSection />
      <FeaturesSection />
      <AutomationsSection />
      <MetricsSection />
      <VisualBreakSection />
      <OmnichannelSection />
      <ShowcaseSection />
      <AISection />
      <TestimonialsSection />
      <CTASection />
      <Footer />
    </div>
  );
};

export default Index;
