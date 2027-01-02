import { motion } from "motion/react";
import { LandingCommunityStatsSection } from "./components/LandingCommunityStatsSection";
import { LandingHeroSection } from "./components/LandingHeroSection";
import { LandingPillarsSection } from "./components/LandingPillarsSection";

interface LandingPageProps {
  onOpenRegister: () => void;
  onOpenLogin: () => void;
}

export function LandingPage({ onOpenRegister, onOpenLogin }: LandingPageProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-12 pb-10"
    >
      <LandingHeroSection
        onOpenRegister={onOpenRegister}
        onOpenLogin={onOpenLogin}
      />

      <LandingCommunityStatsSection onOpenRegister={onOpenRegister} />

      <LandingPillarsSection />
    </motion.div>
  );
}
