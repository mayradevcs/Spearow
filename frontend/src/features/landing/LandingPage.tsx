import { Link } from "react-router";
import { motion } from "motion/react";
import { ArrowRight, UserPlus } from "lucide-react";
import { FeedSessionCard, FeedSkeleton, usePublicFeedQuery } from "../feed";
import { InteractiveShowcase } from "./components/InteractiveShowcase";
import { LandingCommunityStatsSection } from "./components/LandingCommunityStatsSection";
import { LandingHeroSection } from "./components/LandingHeroSection";
import { LandingPillarsSection } from "./components/LandingPillarsSection";

interface LandingPageProps {
  onOpenRegister: () => void;
  onOpenLogin: () => void;
}

export function LandingPage({ onOpenRegister, onOpenLogin }: LandingPageProps) {
  const feedQuery = usePublicFeedQuery();
  const feedItems = (feedQuery.data ?? []).slice(0, 5);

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

      <div id="simulador" className="scroll-mt-24">
        <InteractiveShowcase onOpenRegister={onOpenRegister} />
      </div>

      <LandingPillarsSection />

      <section id="feed-publico" className="scroll-mt-24 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-hud-mono text-[0.6875rem] uppercase tracking-widest text-[#8B5CF6]">
              [ FEED PÚBLICO // ATIVIDADE DA COMUNIDADE ]
            </p>
            <h2 className="font-pixel mt-1 text-2xl font-bold text-zinc-100">
              Últimas sessões registradas
            </h2>
          </div>

          <Link
            to="/feed"
            className="font-hud-mono inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#111622] px-3 py-1.5 text-xs text-zinc-300 transition-colors hover:border-[#38BDF8]/45 hover:text-[#38BDF8]"
          >
            <span>Ver feed completo</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {feedQuery.isLoading ? (
          <FeedSkeleton count={3} />
        ) : feedQuery.isError ? (
          <div
            role="alert"
            data-testid="landing-feed-error"
            className="rounded-xl border border-rose-500/30 bg-[#111622] p-8 text-center space-y-2"
          >
            <p className="font-hud-mono text-xs uppercase tracking-wider text-rose-300">
              Não foi possível carregar o feed público agora.
            </p>
            <p className="mx-auto max-w-md text-xs text-zinc-400">
              Tente novamente em instantes.
            </p>
          </div>
        ) : feedItems.length === 0 ? (
          <div
            data-testid="landing-feed-empty"
            className="rounded-xl border border-white/10 bg-[#111622] p-8 text-center space-y-3"
          >
            <p className="font-hud-mono text-xs uppercase tracking-wider text-zinc-300">
              Nenhuma sessão pública disponível no momento.
            </p>
            <p className="mx-auto max-w-md text-xs text-zinc-400">
              Assim que a comunidade registrar sessões públicas na API, os
              checkpoints aparecerão aqui em tempo real.
            </p>
            <div>
              <button
                type="button"
                onClick={onOpenRegister}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/45 bg-[#38BDF8]/15 px-4 py-2 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/25"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Cadastre-se já</span>
              </button>
            </div>
          </div>
        ) : (
          <ul className="space-y-4">
            {feedItems.map((item) => (
              <li key={item.id}>
                <FeedSessionCard item={item} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </motion.div>
  );
}
