import { Play, Plus, Swords } from "lucide-react";
import legendsGroupImg from "../../../assets/home-hero-legends.png";
import type {
  AnalyticsDto,
  PlayerProfileDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import {
  diffDaysFromReference,
  resolveShelfEntry,
} from "../../../shared/lib/activityStats";
import {
  abbreviatePlatform,
  getFirstName,
} from "../../../shared/lib/formatters";
import { HomeHeroTelemetryStrip } from "./HomeHeroTelemetryStrip";

const RECENT_SESSION_WINDOW_DAYS = 14;

const FULL_PLATFORM_NAMES: Record<string, string> = {
  PS5: "PlayStation 5",
  PS4: "PlayStation 4",
  PS3: "PlayStation 3",
  PS2: "PlayStation 2",
  PS1: "PlayStation",
  Switch: "Nintendo Switch",
  "Switch 2": "Nintendo Switch 2",
  "3DS": "Nintendo 3DS",
  DS: "Nintendo DS",
  N64: "Nintendo 64",
  SNES: "Super Nintendo",
  "Xbox Series": "Xbox Series X|S",
};

interface ResolvedLastSession {
  entry: ShelfEntryDto | null;
  title: string;
  platform: string;
  sessionDate: string;
}

function formatPlatformDisplayName(platform: string): string {
  const trimmed = platform.trim();
  if (!trimmed) return "";
  return FULL_PLATFORM_NAMES[trimmed] ?? trimmed;
}

function formatShortGameTitle(title: string): string {
  const trimmed = title.trim();
  const colonIdx = trimmed.indexOf(":");
  if (colonIdx > 2 && trimmed.length > 20) {
    return trimmed.slice(0, colonIdx).trim();
  }
  return trimmed;
}

function resolveLatestSession(
  analytics: AnalyticsDto,
  shelf: ShelfEntryDto[]
): ResolvedLastSession | null {
  let latest: ResolvedLastSession | null = null;

  const consider = (candidate: ResolvedLastSession) => {
    if (!candidate.title || !candidate.sessionDate) return;
    if (!latest || candidate.sessionDate > latest.sessionDate) {
      latest = candidate;
    }
  };

  for (const session of analytics.recentSessions) {
    const entry = resolveShelfEntry(
      shelf,
      session.shelfEntryId,
      session.gameTitle
    );
    consider({
      entry,
      title: session.gameTitle,
      platform: session.platform || entry?.playedPlatform || entry?.platform || "",
      sessionDate: session.sessionDate,
    });
  }

  for (const entry of shelf) {
    const platform = entry.playedPlatform || entry.platform || "";
    if (entry.lastSessionDate) {
      consider({
        entry,
        title: entry.title,
        platform,
        sessionDate: entry.lastSessionDate,
      });
    }
    for (const log of entry.logs) {
      if (log.sessionDate) {
        consider({
          entry,
          title: entry.title,
          platform,
          sessionDate: log.sessionDate,
        });
      }
    }
  }

  return latest;
}

export interface HomeHeroStageProps {
  player: PlayerProfileDto;
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  isNewView: boolean;
  isLoading?: boolean;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  onOpenCommandPalette?: () => void;
}

export function HomeHeroStage({
  player,
  shelf,
  analytics,
  isNewView,
  isLoading = false,
  onOpenLogSession,
  onOpenCommandPalette,
}: HomeHeroStageProps) {
  const firstName = getFirstName(player.displayName);
  const lastSession = isNewView ? null : resolveLatestSession(analytics, shelf);
  const daysSinceLastSession = lastSession
    ? diffDaysFromReference(lastSession.sessionDate, analytics.todayDate)
    : Number.MAX_SAFE_INTEGER;
  const hasRecentSession =
    Boolean(lastSession) &&
    daysSinceLastSession >= -1 &&
    daysSinceLastSession <= RECENT_SESSION_WINDOW_DAYS;

  const platformDisplay = lastSession
    ? formatPlatformDisplayName(lastSession.platform)
    : "";
  const platformAbbr = lastSession?.platform
    ? abbreviatePlatform(lastSession.platform)
    : "";
  const shortTitle = lastSession ? formatShortGameTitle(lastSession.title) : "";

  const handleResumeLastGame = () => {
    if (lastSession?.entry && onOpenLogSession) {
      onOpenLogSession(lastSession.entry);
      return;
    }
    onOpenCommandPalette?.();
  };

  const handleLogAnotherSession = () => {
    onOpenCommandPalette?.();
  };

  const isInitialLoading = isLoading && shelf.length === 0;

  return (
    <div className="space-y-5">
      <section
        data-testid="home-hero-stage"
        className="relative overflow-hidden border-b border-[#161C2B] bg-[#0B0F17] pt-6 -mx-4 sm:-mx-8 lg:-mx-12 -mt-4 sm:-mt-6"
      >
        {/* Grid sutil 1px em overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#161B26_1px,transparent_1px),linear-gradient(to_bottom,#161B26_1px,transparent_1px)] bg-[size:32px_32px] opacity-40"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-6 flex items-center justify-between min-h-[250px] lg:min-h-[280px]">
          {/* Lado Esquerdo: Conteúdo Dinâmico */}
          <div className="relative z-10 flex flex-col justify-center space-y-3 max-w-xl pb-6">
            {/* Badges Superiores (Tags) */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono inline-flex items-center gap-1.5 rounded-[2px] border border-[#10B981]/30 bg-[#0B1715]/80 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-[#10B981]">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[#10B981]"
                />
                @{player.username}
              </span>

              {analytics.dominantGenre && !isNewView && (
                <span className="font-mono inline-flex items-center gap-1.5 rounded-[2px] border border-[#38BDF8]/30 bg-[#0C1524]/80 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-[#38BDF8]">
                  <Swords className="h-3 w-3 shrink-0" />
                  GÊNERO: {analytics.dominantGenre}
                </span>
              )}
            </div>

            {/* Saudação */}
            <h1 className="text-4xl lg:text-[44px] font-black text-white tracking-tight leading-none">
              Olá, {firstName}!
            </h1>

            {/* Chamada Condicional */}
            {isInitialLoading ? (
              <div aria-hidden="true" className="space-y-3 pt-1">
                <div className="h-5 w-80 max-w-full rounded bg-white/[0.06] animate-pulse" />
                <div className="h-4 w-64 max-w-full rounded bg-white/[0.05] animate-pulse" />
                <div className="h-9 w-56 rounded-[2px] bg-white/[0.06] animate-pulse" />
              </div>
            ) : hasRecentSession && lastSession ? (
              <div>
                <div className="space-y-1.5">
                  <p className="text-base lg:text-lg font-semibold text-[#38BDF8] leading-snug max-w-[540px]">
                    Continue jogando e veja sua história nos games ganhar vida
                  </p>
                  <p className="text-sm text-[#8A95A5]">
                    {lastSession.title}
                    {platformDisplay ? ` no ${platformDisplay}` : ""}
                  </p>
                </div>

                <div className="flex flex-row flex-wrap items-center gap-3 mt-5">
                  <button
                    type="button"
                    data-testid="hero-continue-btn"
                    onClick={handleResumeLastGame}
                    className="w-fit whitespace-nowrap px-4 py-2.5 text-xs font-mono uppercase tracking-wide bg-[#38BDF8]/10 text-[#38BDF8] border border-[#38BDF8] hover:bg-[#38BDF8]/20 rounded-[2px] font-bold transition-all inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate max-w-[260px] sm:max-w-none">
                      CONTINUAR: {shortTitle}
                      {platformAbbr ? ` (${platformAbbr})` : ""}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="hero-log-another-btn"
                    onClick={handleLogAnotherSession}
                    className="w-fit whitespace-nowrap px-4 py-2.5 text-xs font-mono uppercase tracking-wide bg-[#111622] text-[#9CA3AF] border border-[#1E2433] hover:text-white hover:border-white/30 rounded-[2px] font-semibold transition-all inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span>REGISTRAR OUTRA SESSÃO</span>
                  </button>
                </div>
              </div>
            ) : lastSession ? (
              <div>
                <div className="space-y-1.5">
                  <p className="text-base lg:text-lg font-semibold text-[#38BDF8] leading-snug max-w-[540px]">
                    Continue jogando e veja sua história nos games ganhar vida
                  </p>
                  <p className="text-sm text-[#8A95A5]">
                    Continue {lastSession.title}
                    {platformDisplay ? ` no ${platformDisplay}` : ""}
                  </p>
                </div>

                <div className="flex flex-row flex-wrap items-center gap-3 mt-5">
                  <button
                    type="button"
                    data-testid="hero-log-session-btn"
                    onClick={handleLogAnotherSession}
                    className="w-fit whitespace-nowrap px-4 py-2.5 text-xs font-mono uppercase tracking-wide bg-[#111622] text-white border border-[#1E2433] hover:border-white/30 hover:bg-[#161C2B] rounded-[2px] font-semibold transition-all inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span>REGISTRAR SESSÃO</span>
                  </button>

                  <button
                    type="button"
                    data-testid="hero-last-game-btn"
                    onClick={handleResumeLastGame}
                    className="w-fit whitespace-nowrap px-4 py-2.5 text-xs font-mono uppercase tracking-wide bg-[#111622] text-[#9CA3AF] border border-[#1E2433] hover:text-white hover:border-[#38BDF8]/40 rounded-[2px] transition-all inline-flex items-center gap-2 cursor-pointer max-w-full"
                  >
                    <Play className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      Último jogo:{" "}
                      <strong className="font-semibold text-zinc-200">
                        {lastSession.title}
                      </strong>
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="space-y-1.5">
                  <p className="text-base lg:text-lg font-semibold text-[#38BDF8] leading-snug max-w-[540px]">
                    Registre suas jogatinas e jogue muito mais
                  </p>
                  <p className="text-sm text-[#8A95A5] max-w-[540px]">
                    {isNewView
                      ? `Bem-vindo, ${firstName}! Sua estante está vazia — cadastre seu primeiro jogo para registrar sessões.`
                      : "Você ainda não registrou nenhuma sessão hoje — escolha uma campanha abaixo para continuar."}
                  </p>
                </div>

                <div className="flex flex-row flex-wrap items-center gap-3 mt-5">
                  <button
                    type="button"
                    data-testid="hero-log-session-btn"
                    onClick={handleLogAnotherSession}
                    className="w-fit whitespace-nowrap px-4 py-2.5 text-xs font-mono uppercase tracking-wide bg-[#111622] text-white border border-[#1E2433] hover:border-white/30 hover:bg-[#161C2B] rounded-[2px] font-semibold transition-all inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span>REGISTRAR SESSÃO</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Lado Direito: Mural de Personagens (Kratos, Ryu, Gengar, Link) */}
          <div className="hidden lg:block absolute bottom-0 right-4 xl:right-6 h-full pointer-events-none select-none">
            <img
              src={legendsGroupImg}
              alt="Kratos, Ryu, Gengar e Link"
              className="h-full w-auto max-w-none object-contain object-bottom block drop-shadow-[0_0_18px_rgba(0,0,0,0.6)]"
            />
          </div>
        </div>
      </section>

      {isInitialLoading ? (
        <div
          aria-hidden="true"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3"
        >
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-[88px] rounded-lg border-l-2 border-l-white/15 bg-[#161C2B] px-3.5 py-3 animate-pulse"
            >
              <div className="h-2.5 w-20 rounded bg-white/[0.06]" />
              <div className="mt-2.5 h-6 w-14 rounded bg-white/[0.08]" />
              <div className="mt-2 h-2.5 w-28 rounded bg-white/[0.05]" />
            </div>
          ))}
        </div>
      ) : (
        !isNewView && (
          <HomeHeroTelemetryStrip shelf={shelf} analytics={analytics} />
        )
      )}
    </div>
  );
}
