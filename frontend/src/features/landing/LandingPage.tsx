import { Link } from "react-router";
import { motion } from "motion/react";
import { ArrowRight, BookmarkCheck, Clock, Layers, UserPlus } from "lucide-react";
import { usePublicFeedQuery } from "../feed/api/feedApi";
import { FeedSessionCard } from "../feed/components/FeedSessionCard";
import { FeedSkeleton } from "../feed/components/FeedSkeleton";
import { InteractiveShowcase } from "./components/InteractiveShowcase";
import heroTrophyImg from "../../assets/hero-trophy.jpg";
import spearowLogo from "../../assets/spearow-logo.webp";

interface LandingPageProps {
  onOpenRegister: () => void;
  onOpenLogin: () => void;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: "easeOut" as const },
  },
};

const PILLARS = [
  {
    code: "01 // ESTANTE",
    title: "Quero Jogar, Jogando Agora e Zerados",
    description:
      "Todo jogo entra na fila sem pressão. A promoção para Jogando Agora acontece apenas quando você registra sua primeira sessão.",
    accent: "text-[#10B981]",
    icon: Layers,
  },
  {
    code: "02 // RELÓGIO RADIAL",
    title: "Registro manual com snap de 15m",
    description:
      "Zero cronômetro ao vivo te vigiando. Termine sua jogatina e gire o seletor radial para registrar exatamente quanto tempo jogou.",
    accent: "text-[#38BDF8]",
    icon: Clock,
  },
  {
    code: "03 // SAVE SLOT",
    title: "Checkpoints de 140 caracteres",
    description:
      "Anote em uma frase onde parou na história para retomar semanas depois sem perder o fio da campanha.",
    accent: "text-[#8B5CF6]",
    icon: BookmarkCheck,
  },
];

export function LandingPage({
  onOpenRegister,
  onOpenLogin,
}: LandingPageProps) {
  const feedQuery = usePublicFeedQuery();
  const feedItems = (feedQuery.data ?? []).slice(0, 5);

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-12 pb-10"
    >
      {/* Hero Section HUD */}
      <motion.section
        variants={itemVariants}
        className="hud-panel hud-brackets relative overflow-hidden rounded-2xl p-6 sm:p-10 shadow-2xl"
      >
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="relative z-10">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-hud-mono rounded-md border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-[#38BDF8]">
                [ SPEAROW // DIÁRIO SINGLE-PLAYER ]
              </span>
              <span className="font-hud-mono inline-flex items-center gap-1.5 rounded-md border border-[#10B981]/35 bg-[#10B981]/10 px-2.5 py-1 text-[11px] uppercase tracking-wider text-[#10B981]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                SEM NOTAS • SEM CRONÔMETRO
              </span>
            </div>

            <div className="mt-5 inline-flex items-center">
              <img
                src={spearowLogo}
                alt="Spearow"
                className="h-16 sm:h-20 w-auto object-contain mix-blend-lighten select-none drop-shadow-[0_0_24px_rgba(139,92,246,0.35)]"
              />
            </div>

            <h1 className="font-pixel mt-4 max-w-4xl text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.08] tracking-tight text-zinc-100">
              SEU DIÁRIO DE CAMPANHAS.{" "}
              <span className="bg-gradient-to-r from-[#38BDF8] via-[#8B5CF6] to-[#10B981] bg-clip-text text-transparent">
                SEM NOTAS. SEM PRESSÃO.
              </span>
            </h1>

            <p className="mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-zinc-300">
              Organize{" "}
              <span className="text-zinc-100 font-medium">Quero Jogar</span>,{" "}
              <span className="text-[#10B981] font-medium">Jogando Agora</span> e{" "}
              <span className="text-zinc-100 font-medium">Zerados</span>, registre o
              tempo no relógio visual com snap de 15 minutos e salve exatamente onde
              parou em até 140 caracteres.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={onOpenRegister}
                className="inline-flex items-center gap-2 rounded-xl border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#38BDF8]/30 hud-glow-cyan"
              >
                <UserPlus className="h-4 w-4 text-[#38BDF8]" />
                <span>Cadastre-se já</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={onOpenLogin}
                className="inline-flex items-center gap-2 rounded-xl border border-white/[0.12] bg-[#06070A] px-5 py-3 text-sm font-semibold text-zinc-200 transition-colors hover:border-[#8B5CF6]/50 hover:text-white"
              >
                <span>Já tenho conta</span>
                <ArrowRight className="h-4 w-4 text-[#8B5CF6]" />
              </motion.button>
            </div>

            <div className="font-hud-mono mt-7 flex flex-wrap gap-2 border-t border-white/[0.08] pt-5 text-[11px] text-zinc-400">
              <span className="rounded border border-white/[0.08] bg-[#06070A] px-2.5 py-1">
                [ 0 ESTRELAS ]
              </span>
              <span className="rounded border border-white/[0.08] bg-[#06070A] px-2.5 py-1">
                [ SNAP 15 MIN ]
              </span>
              <span className="rounded border border-white/[0.08] bg-[#06070A] px-2.5 py-1">
                [ SAVE SLOT 140c ]
              </span>
              <span className="rounded border border-white/[0.08] bg-[#06070A] px-2.5 py-1">
                [ QUERO JOGAR → JOGANDO ]
              </span>
            </div>
          </div>

          <div className="relative mx-auto flex w-full max-w-[260px] items-center justify-center sm:max-w-[300px] lg:max-w-none">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 rounded-full bg-gradient-to-tr from-[#8B5CF6]/25 via-[#38BDF8]/15 to-[#10B981]/20 blur-3xl"
            />
            <img
              src={heroTrophyImg}
              alt="Troféu estilizado de campanhas zeradas no Spearow"
              className="relative z-10 aspect-square w-full object-contain mix-blend-lighten [mask-image:radial-gradient(closest-side,black_76%,transparent_100%)] select-none"
            />
          </div>
        </div>
      </motion.section>

      {/* Preview Interativo / Showcase Visual */}
      <motion.div variants={itemVariants}>
        <InteractiveShowcase onOpenRegister={onOpenRegister} />
      </motion.div>

      {/* 3 Pilares HUD */}
      <motion.section
        variants={itemVariants}
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        {PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <div
              key={pillar.code}
              className="hud-panel rounded-xl p-5 space-y-2.5 transition-colors hover:border-white/[0.16]"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`font-hud-mono text-[11px] font-semibold uppercase tracking-widest ${pillar.accent}`}
                >
                  {pillar.code}
                </span>
                <Icon className={`h-4 w-4 ${pillar.accent}`} />
              </div>
              <h2 className="font-pixel text-lg font-bold text-zinc-100">
                {pillar.title}
              </h2>
              <p className="text-xs leading-relaxed text-zinc-400">
                {pillar.description}
              </p>
            </div>
          );
        })}
      </motion.section>

      {/* Feed Público Real (Abaixo da Dobra) */}
      <motion.section variants={itemVariants} className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-hud-mono text-[11px] uppercase tracking-widest text-[#8B5CF6]">
              [ FEED PÚBLICO // ATIVIDADE DA COMUNIDADE ]
            </p>
            <h2 className="font-pixel mt-1 text-2xl font-bold text-zinc-100">
              Últimas sessões registradas
            </h2>
          </div>

          <Link
            to="/feed"
            className="font-hud-mono inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0D1017] px-3 py-1.5 text-xs text-zinc-300 transition-colors hover:border-[#38BDF8]/45 hover:text-[#38BDF8]"
          >
            <span>Ver feed completo</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {feedQuery.isLoading ? (
          <FeedSkeleton count={3} />
        ) : feedItems.length === 0 ? (
          <div
            data-testid="landing-feed-empty"
            className="hud-panel hud-brackets rounded-xl p-8 text-center space-y-3"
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
      </motion.section>
    </motion.div>
  );
}
