import { Link } from "react-router";
import { motion } from "motion/react";
import {
  ArrowRight,
  BookmarkCheck,
  Clock,
  Gamepad2,
  Layers,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";
import { usePublicFeedQuery } from "../feed/api/feedApi";
import { FeedSessionCard } from "../feed/components/FeedSessionCard";
import { FeedSkeleton } from "../feed/components/FeedSkeleton";
import { useCommunityStatsQuery } from "./api/communityApi";
import { InteractiveShowcase } from "./components/InteractiveShowcase";
import { TypewriterBrand } from "./components/TypewriterBrand";
import heroTrophyImg from "../../assets/hero-trophy.jpg";
import spearowEmblem from "../../assets/spearow-emblem.png";
import communityBgImg from "../../assets/community-bg.webp";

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
    barClass: "bg-[#10B981]",
    borderHoverClass: "hover:border-[#10B981]/45",
    badgeClass: "border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]",
    glowClass: "from-[#10B981]/15 via-transparent to-transparent",
    statusTag: "FILA → JOGANDO → ZERADO",
    icon: Layers,
  },
  {
    code: "02 // RELÓGIO RADIAL",
    title: "Registro manual com snap de 15m",
    description:
      "Zero cronômetro ao vivo te vigiando. Termine sua jogatina e gire o seletor radial para registrar exatamente quanto tempo jogou.",
    accent: "text-[#38BDF8]",
    barClass: "bg-[#38BDF8]",
    borderHoverClass: "hover:border-[#38BDF8]/45",
    badgeClass: "border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#38BDF8]",
    glowClass: "from-[#38BDF8]/15 via-transparent to-transparent",
    statusTag: "15M • 30M • 45M • 1H+",
    icon: Clock,
  },
  {
    code: "03 // SAVE SLOT",
    title: "Checkpoints de 140 caracteres",
    description:
      "Anote em uma frase onde parou na história para retomar semanas depois sem perder o fio da campanha.",
    accent: "text-[#8B5CF6]",
    barClass: "bg-[#8B5CF6]",
    borderHoverClass: "hover:border-[#8B5CF6]/45",
    badgeClass: "border-[#8B5CF6]/30 bg-[#8B5CF6]/10 text-[#8B5CF6]",
    glowClass: "from-[#8B5CF6]/15 via-transparent to-transparent",
    statusTag: "MEMÓRIA // MAX 140 CHARS",
    icon: BookmarkCheck,
  },
];

export function LandingPage({ onOpenRegister, onOpenLogin }: LandingPageProps) {
  const feedQuery = usePublicFeedQuery();
  const communityStatsQuery = useCommunityStatsQuery();
  const feedItems = (feedQuery.data ?? []).slice(0, 5);
  const communityStats = communityStatsQuery.data ?? {
    memberCount: 0,
    totalSessionsLogged: 0,
    totalGamesCompleted: 0,
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-12 pb-10"
    >
      {/* Hero Section HUD — Full Viewport */}
      <motion.section
        variants={itemVariants}
        className="relative flex min-h-[calc(100vh-7.5rem)] items-center border-b border-white/[0.08] py-6 sm:py-10 lg:py-12"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-1/4 h-96 w-96 rounded-full bg-[#38BDF8]/10 blur-[120px]"
        />
        <div className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_460px] xl:grid-cols-[minmax(0,1.2fr)_560px]">
          <div className="relative z-10">
            <div className="inline-flex items-center gap-4 sm:gap-6">
              <img
                src={spearowEmblem}
                alt="Emblema Spearow"
                className="h-24 w-24 sm:h-28 sm:w-28 lg:h-32 lg:w-32 shrink-0 object-contain drop-shadow-[0_0_24px_rgba(139,92,246,0.45)] select-none"
              />

              <TypewriterBrand />
            </div>

            <h1 className="font-pixel mt-5 max-w-4xl text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-bold leading-[1.06] tracking-tight text-zinc-100">
              SEU DIÁRIO DE CAMPANHAS.{" "}
              <span className="bg-gradient-to-r from-[#38BDF8] via-[#8B5CF6] to-[#10B981] bg-clip-text text-transparent">
                SEM NOTAS. SEM PRESSÃO.
              </span>
            </h1>

            <p className="mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-zinc-300">
              Organize{" "}
              <span className="text-zinc-100 font-medium">Quero Jogar</span>,{" "}
              <span className="text-[#10B981] font-medium">Jogando Agora</span>{" "}
              e <span className="text-zinc-100 font-medium">Zerados</span>,
              registre o tempo no relógio visual com snap de 15 minutos e salve
              exatamente onde parou em até 140 caracteres.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={onOpenRegister}
                className="inline-flex items-center gap-2 rounded-xl border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-6 py-3.5 text-sm sm:text-base font-semibold text-white transition-colors hover:bg-[#38BDF8]/30 hud-glow-cyan"
              >
                <UserPlus className="h-4 w-4 text-[#38BDF8]" />
                <span>Cadastre-se já</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={onOpenLogin}
                className="inline-flex items-center gap-2 rounded-xl border border-white/[0.12] bg-[#0D1017] px-6 py-3.5 text-sm sm:text-base font-semibold text-zinc-200 transition-colors hover:border-[#8B5CF6]/50 hover:text-white"
              >
                <span>Já tenho conta</span>
                <ArrowRight className="h-4 w-4 text-[#8B5CF6]" />
              </motion.button>
            </div>

            <div className="font-hud-mono mt-8 flex flex-wrap gap-2.5 border-t border-white/[0.08] pt-6 text-xs text-zinc-400">
              <span className="rounded border border-white/[0.08] bg-[#0D1017] px-3 py-1.5">
                [ 0 ESTRELAS ]
              </span>
              <span className="rounded border border-white/[0.08] bg-[#0D1017] px-3 py-1.5">
                [ SNAP 15 MIN ]
              </span>
              <span className="rounded border border-white/[0.08] bg-[#0D1017] px-3 py-1.5">
                [ SAVE SLOT 140c ]
              </span>
              <span className="rounded border border-white/[0.08] bg-[#0D1017] px-3 py-1.5">
                [ QUERO JOGAR → JOGANDO ]
              </span>
            </div>
          </div>

          <div className="relative mx-auto flex w-full max-w-[340px] items-center justify-center sm:max-w-[440px] lg:max-w-none">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 rounded-full bg-gradient-to-tr from-[#8B5CF6]/25 via-[#38BDF8]/15 to-[#10B981]/15 blur-3xl"
            />
            <motion.img
              src={heroTrophyImg}
              alt="Troféu estilizado de campanhas zeradas no Spearow"
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
              whileHover={{ scale: 1.03 }}
              className="relative z-10 aspect-square w-full object-contain mix-blend-lighten brightness-105 contrast-125 [mask-image:radial-gradient(closest-side,black_58%,transparent_96%)] select-none"
            />
          </div>
        </div>
      </motion.section>

      {/* Contagem de Membros da Comunidade */}
      <motion.section
        id="comunidade"
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        data-testid="landing-community-stats"
        className="scroll-mt-24 hud-panel hud-brackets relative overflow-hidden rounded-2xl p-6 sm:p-8"
      >
        <img
          src={communityBgImg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-35 select-none"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0D1017]/90 via-[#0D1017]/65 to-[#0D1017]/80"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#38BDF8]/15 blur-3xl"
        />
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2 max-w-xl">
            <p className="font-hud-mono inline-flex items-center gap-2 text-[11px] uppercase tracking-widest text-[#10B981]">
              <span className="h-2 w-2 rounded-full bg-[#10B981] animate-pulse" />
              [ COMUNIDADE SPEAROW // AO VIVO ]
            </p>
            <h2 className="font-pixel text-2xl sm:text-3xl font-bold text-zinc-100">
              Gamers metódicos já estão registrando suas campanhas
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed text-zinc-300">
              Junte-se a quem prefere terminar jogos no próprio ritmo, sem
              pressão de placar ou notas.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:min-w-[440px]">
            <div className="rounded-xl border border-[#38BDF8]/35 bg-[#06070A]/80 backdrop-blur-sm p-4 hud-glow-cyan">
              <div className="flex items-center justify-between text-[#38BDF8]">
                <span className="font-hud-mono text-[10px] uppercase tracking-wider">
                  Membros
                </span>
                <Users className="h-4 w-4" />
              </div>
              <p
                data-testid="community-member-count"
                className="font-pixel mt-2 text-3xl sm:text-4xl font-bold text-white tabular-nums"
              >
                {communityStatsQuery.isLoading
                  ? "—"
                  : communityStats.memberCount}
              </p>
              <p className="font-hud-mono mt-1 text-[10px] text-zinc-400">
                participando agora
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.1] bg-[#06070A]/80 backdrop-blur-sm p-4">
              <div className="flex items-center justify-between text-[#8B5CF6]">
                <span className="font-hud-mono text-[10px] uppercase tracking-wider">
                  Sessões
                </span>
                <Gamepad2 className="h-4 w-4" />
              </div>
              <p className="font-pixel mt-2 text-3xl sm:text-4xl font-bold text-zinc-100 tabular-nums">
                {communityStatsQuery.isLoading
                  ? "—"
                  : communityStats.totalSessionsLogged}
              </p>
              <p className="font-hud-mono mt-1 text-[10px] text-zinc-400">
                registradas no diário
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.1] bg-[#06070A]/80 backdrop-blur-sm p-4">
              <div className="flex items-center justify-between text-[#10B981]">
                <span className="font-hud-mono text-[10px] uppercase tracking-wider">
                  Zerados
                </span>
                <Trophy className="h-4 w-4" />
              </div>
              <p className="font-pixel mt-2 text-3xl sm:text-4xl font-bold text-zinc-100 tabular-nums">
                {communityStatsQuery.isLoading
                  ? "—"
                  : communityStats.totalGamesCompleted}
              </p>
              <p className="font-hud-mono mt-1 text-[10px] text-zinc-400">
                campanhas concluídas
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
          <span className="font-hud-mono text-[11px] text-zinc-300">
            Crie sua estante gratuita e comece seu primeiro checkpoint hoje.
          </span>
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={onOpenRegister}
            className="inline-flex items-center gap-2 rounded-xl border border-[#10B981]/50 bg-[#10B981]/15 px-4 py-2 text-xs font-semibold text-[#10B981] transition-colors hover:bg-[#10B981]/25 hover:text-white"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Participar da comunidade</span>
          </motion.button>
        </div>
      </motion.section>

      {/* Preview Interativo / Showcase Visual */}
      <motion.div id="simulador" variants={itemVariants} className="scroll-mt-24">
        <InteractiveShowcase onOpenRegister={onOpenRegister} />
      </motion.div>

      {/* 3 Pilares HUD */}
      <section id="pilares" className="scroll-mt-24 grid grid-cols-1 gap-4 md:grid-cols-3">
        {PILLARS.map((pillar, index) => {
          const Icon = pillar.icon;
          return (
            <motion.article
              key={pillar.code}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{
                duration: 0.35,
                delay: index * 0.1,
                ease: "easeOut",
              }}
              whileHover={{ y: -6, scale: 1.015 }}
              className={`hud-panel group relative overflow-hidden rounded-xl p-5 flex flex-col justify-between space-y-4 transition-colors duration-300 ${pillar.borderHoverClass}`}
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${pillar.glowClass} opacity-0 transition-opacity duration-300 group-hover:opacity-100`}
              />
              <div
                aria-hidden="true"
                className={`absolute top-0 left-0 h-[2px] w-12 ${pillar.barClass} transition-all duration-300 group-hover:w-full`}
              />

              <div className="relative z-10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span
                    className={`font-hud-mono text-[11px] font-semibold uppercase tracking-widest ${pillar.accent}`}
                  >
                    {pillar.code}
                  </span>
                  <span
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${pillar.badgeClass} transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <h2 className="font-pixel text-lg font-bold text-zinc-100">
                  {pillar.title}
                </h2>
                <p className="text-xs leading-relaxed text-zinc-400">
                  {pillar.description}
                </p>
              </div>

              <div className="relative z-10 flex items-center justify-between border-t border-white/[0.06] pt-3">
                <span className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400 group-hover:text-zinc-200 transition-colors">
                  {pillar.statusTag}
                </span>
                <span className="relative flex h-2 w-2">
                  <span
                    className={`absolute inline-flex h-full w-full animate-ping rounded-full ${pillar.barClass} opacity-60`}
                  />
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${pillar.barClass}`}
                  />
                </span>
              </div>
            </motion.article>
          );
        })}
      </section>

      {/* Feed Público Real (Abaixo da Dobra) */}
      <motion.section id="feed-publico" variants={itemVariants} className="scroll-mt-24 space-y-5">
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
