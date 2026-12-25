import { motion } from "motion/react";
import { Gamepad2, Trophy, UserPlus, Users } from "lucide-react";
import communityBgImg from "../../../assets/community-bg.webp";
import { useCommunityStatsQuery } from "../api/communityApi";

export function LandingCommunityStatsSection({
  onOpenRegister,
}: {
  onOpenRegister: () => void;
}) {
  const communityStatsQuery = useCommunityStatsQuery();
  const communityStats = communityStatsQuery.data;
  const showPlaceholder =
    communityStatsQuery.isLoading || communityStatsQuery.isError || !communityStats;

  return (
    <motion.section
      id="comunidade"
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      data-testid="landing-community-stats"
      className="scroll-mt-24 relative overflow-hidden rounded-2xl border border-white/10 bg-[#111622] p-6 sm:p-8"
    >
      <img
        src={communityBgImg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-35 select-none"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#111622]/94 via-[#111622]/75 to-[#111622]/88"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#38BDF8]/15 blur-3xl"
      />
      <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2 max-w-xl">
          <p className="font-hud-mono inline-flex items-center gap-2 text-[11px] uppercase tracking-widest text-[#10B981]">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" />
            [ COMUNIDADE SPEAROW ]
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-zinc-100">
            Gamers metódicos já estão registrando suas campanhas
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-zinc-300">
            Junte-se a quem prefere terminar jogos no próprio ritmo, sem pressão
            de placar ou notas.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:min-w-[440px]">
          <div className="rounded-xl border border-[#38BDF8]/35 bg-[#161C2B]/90 backdrop-blur-sm p-4 hud-glow-cyan">
            <div className="flex items-center justify-between text-[#38BDF8]">
              <span className="font-hud-mono text-[10px] uppercase tracking-wider">
                Membros
              </span>
              <Users className="h-4 w-4" />
            </div>
            <p
              data-testid="community-member-count"
              className="mt-2 text-3xl sm:text-4xl font-bold text-white tabular-nums"
            >
              {showPlaceholder ? "—" : communityStats.memberCount}
            </p>
            <p className="font-hud-mono mt-1 text-[10px] text-zinc-400">
              contas criadas
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#161C2B]/90 backdrop-blur-sm p-4">
            <div className="flex items-center justify-between text-[#8B5CF6]">
              <span className="font-hud-mono text-[10px] uppercase tracking-wider">
                Sessões
              </span>
              <Gamepad2 className="h-4 w-4" />
            </div>
            <p className="mt-2 text-3xl sm:text-4xl font-bold text-zinc-100 tabular-nums">
              {showPlaceholder ? "—" : communityStats.totalSessionsLogged}
            </p>
            <p className="font-hud-mono mt-1 text-[10px] text-zinc-400">
              registradas no diário
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#161C2B]/90 backdrop-blur-sm p-4">
            <div className="flex items-center justify-between text-[#10B981]">
              <span className="font-hud-mono text-[10px] uppercase tracking-wider">
                Zerados
              </span>
              <Trophy className="h-4 w-4" />
            </div>
            <p className="mt-2 text-3xl sm:text-4xl font-bold text-zinc-100 tabular-nums">
              {showPlaceholder ? "—" : communityStats.totalGamesCompleted}
            </p>
            <p className="font-hud-mono mt-1 text-[10px] text-zinc-400">
              campanhas concluídas
            </p>
          </div>
        </div>
      </div>

      {communityStatsQuery.isError && (
        <p role="alert" className="relative z-10 mt-3 text-xs text-rose-300">
          Não foi possível carregar os números da comunidade agora.
        </p>
      )}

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
  );
}
