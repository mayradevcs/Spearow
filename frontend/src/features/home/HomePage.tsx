import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { motion } from "motion/react";
import {
  ArrowRight,
  BookmarkCheck,
  Clock,
  Compass,
  Play,
  Plus,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import type {
  AnalyticsDto,
  AvatarColor,
  FriendActivityDto,
  PlayerProfileDto,
  ShelfEntryDto,
} from "../../shared/api/types";
import {
  formatDurationCompact,
  formatHoursDecimal,
  getAvatarInitials,
  getFirstName,
} from "../../shared/lib/formatters";
import { parseSessionMinutes } from "../../shared/lib/sessionTimeParser";

export interface HomePageProps {
  player: PlayerProfileDto;
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  friends: FriendActivityDto[];
  onRegisterSession: (
    entryId: string,
    payload: {
      percentageReached: number;
      minutesPlayed: number | null;
      note: string | null;
    }
  ) => Promise<void>;
  onStartGame: (entryId: string) => Promise<void>;
  onAddRecommendation: (gameId: string) => Promise<void>;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  onOpenCommandPalette?: () => void;
}

const AVATAR_GRADIENTS: Record<AvatarColor, string> = {
  violet: "from-[#8B5CF6] to-purple-700",
  fuchsia: "from-fuchsia-500 to-pink-700",
  indigo: "from-[#38BDF8] to-indigo-700",
  emerald: "from-[#10B981] to-teal-700",
};

export function HomePage({
  player,
  shelf,
  analytics,
  friends,
  onRegisterSession,
  onStartGame,
  onAddRecommendation,
  onOpenLogSession,
  onOpenCommandPalette,
}: HomePageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const isNewView = searchParams.get("visao") === "novo" || shelf.length === 0;
  const [openSessionId, setOpenSessionId] = useState<string | null>(null);
  const [pct, setPct] = useState("0");
  const [hours, setHours] = useState("");
  const [note, setNote] = useState("");

  const firstName = getFirstName(player.displayName);
  const playingNow = shelf.filter((s) => s.status === "jogando-agora");
  const wantToPlay = shelf.filter((s) => s.status === "quero-jogar");
  const completedCount = shelf.filter((s) => s.status === "finalizados").length;
  const heroCoverUrl =
    playingNow[0]?.coverUrl ??
    shelf.find((entry) => Boolean(entry.coverUrl))?.coverUrl ??
    null;

  const totalMinutes =
    analytics.totalMinutes > 0
      ? analytics.totalMinutes
      : shelf.reduce((acc, item) => acc + item.totalMinutes, 0);

  const greetingText = isNewView
    ? `Bem-vindo, ${firstName}! Sua estante está vazia.`
    : analytics.todaySummary.totalMinutes > 0
      ? `Hoje você já registrou ${formatHoursDecimal(analytics.todaySummary.totalMinutes)} de campanha.`
      : "Você ainda não registrou nenhuma sessão hoje.";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="space-y-8 pb-6"
    >
      {/* Hero Command Center HUD com Ambient Cover Glow + Telemetria inline */}
      <section className="hud-panel hud-brackets relative overflow-hidden rounded-sm p-6 sm:p-7 shadow-2xl">
        {!isNewView && heroCoverUrl && (
          <>
            <img
              src={heroCoverUrl}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover blur-3xl opacity-20 saturate-150"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06070A]/92 via-[#06070A]/80 to-[#06070A]/90"
            />
          </>
        )}

        <div className="relative z-10 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <p className="font-hud-mono text-[10px] uppercase tracking-widest text-[#38BDF8]">
                [ PAINEL DO JOGADOR // @{player.username} ]
              </p>
              <h1 className="font-pixel text-3xl sm:text-4xl font-bold tracking-tight text-zinc-100">
                Olá, {firstName}
              </h1>
              <p className="text-sm text-zinc-300 max-w-xl">{greetingText}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {onOpenCommandPalette && (
                <button
                  type="button"
                  onClick={onOpenCommandPalette}
                  className="hud-cut-sm font-hud-mono inline-flex items-center gap-2 border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#38BDF8]/30 hud-glow-cyan"
                >
                  <Search className="h-3.5 w-3.5 text-[#38BDF8]" />
                  <span>Registrar Jogatina (Ctrl+K)</span>
                </button>
              )}

              <div className="flex items-center gap-1 rounded-sm bg-[#06070A]/90 p-1 border border-white/[0.08] text-xs">
                <button
                  type="button"
                  onClick={() => setSearchParams({})}
                  className={`relative px-3 py-1.5 rounded-sm font-medium transition-colors ${
                    !isNewView
                      ? "text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {!isNewView && (
                    <motion.span
                      layoutId="home-view-tab"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-sm border border-[#38BDF8]/40 bg-[#38BDF8]/15"
                    />
                  )}
                  <span className="relative z-10">Minha Home</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSearchParams({ visao: "novo" })}
                  className={`relative px-3 py-1.5 rounded-sm font-medium transition-colors ${
                    isNewView
                      ? "text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {isNewView && (
                    <motion.span
                      layoutId="home-view-tab"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-sm border border-[#38BDF8]/40 bg-[#38BDF8]/15"
                    />
                  )}
                  <span className="relative z-10">Sem cadastros</span>
                </button>
              </div>
            </div>
          </div>

          {/* Faixa compacta de telemetria HUD inline (zero caixas BI isoladas) */}
          {!isNewView && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-white/[0.08] pt-4">
              <div className="border-l-2 border-[#38BDF8] pl-3">
                <h2 className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                  Sessão de hoje
                </h2>
                <p className="font-hud-mono text-xl font-bold text-[#38BDF8] mt-0.5 tabular-nums">
                  {formatHoursDecimal(analytics.todaySummary.totalMinutes)}
                </p>
                <p className="truncate text-[11px] text-zinc-400 mt-0.5">
                  {analytics.todaySummary.gameTitles.length > 0
                    ? analytics.todaySummary.gameTitles.join(", ")
                    : "Nenhuma sessão registrada hoje"}
                </p>
              </div>

              <div className="border-l-2 border-[#8B5CF6] pl-3">
                <h2 className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                  Sessão de ontem
                </h2>
                <p className="font-hud-mono text-xl font-bold text-[#8B5CF6] mt-0.5 tabular-nums">
                  {formatHoursDecimal(analytics.yesterdaySummary.totalMinutes)}
                </p>
                <p className="truncate text-[11px] text-zinc-400 mt-0.5">
                  {analytics.yesterdaySummary.gameTitles.length > 0
                    ? analytics.yesterdaySummary.gameTitles.join(", ")
                    : "Nenhuma sessão registrada ontem"}
                </p>
              </div>

              <div className="border-l-2 border-[#10B981] pl-3">
                <p className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                  Em andamento
                </p>
                <p className="font-hud-mono text-xl font-bold text-[#10B981] mt-0.5 tabular-nums">
                  {playingNow.length}{" "}
                  <span className="text-xs font-normal text-zinc-400">
                    {playingNow.length === 1 ? "campanha" : "campanhas"}
                  </span>
                </p>
                <p className="truncate text-[11px] text-zinc-400 mt-0.5">
                  {wantToPlay.length} na fila • {completedCount}{" "}
                  {completedCount === 1 ? "zerado" : "zerados"}
                </p>
              </div>

              <div className="border-l-2 border-white/25 pl-3">
                <p className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                  Histórico total
                </p>
                <p className="font-hud-mono text-xl font-bold text-zinc-100 mt-0.5 tabular-nums">
                  {totalMinutes > 0
                    ? formatDurationCompact(totalMinutes)
                    : "0m"}
                </p>
                <p className="truncate text-[11px] text-zinc-400 mt-0.5">
                  {analytics.totalSessions}{" "}
                  {analytics.totalSessions === 1
                    ? "sessão registrada"
                    : "sessões registradas"}
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {isNewView ? (
        <section
          data-testid="community_invite_card"
          className="hud-panel hud-brackets rounded-sm p-6 sm:p-8 space-y-6"
        >
          <div className="space-y-2">
            <p className="font-hud-mono text-[11px] uppercase tracking-widest text-[#8B5CF6]">
              [ INÍCIO RÁPIDO // ZERO CAMPANHAS ]
            </p>
            <h2 className="font-pixel text-2xl sm:text-3xl font-bold text-zinc-100">
              Comece seu diário de campanhas no Spearow
            </h2>
            <p className="text-sm text-zinc-300 max-w-2xl leading-relaxed">
              Registre apenas jogos com história fechada, acompanhe seu tempo
              manual em passos de 15 minutos e salve checkpoints curtos para
              nunca perder o fio da campanha.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-y border-white/[0.08] py-4">
            <div className="border-l-2 border-[#38BDF8] pl-3">
              <p className="font-hud-mono text-[10px] uppercase tracking-wider text-[#38BDF8]">
                01 // FILA
              </p>
              <p className="text-xs text-zinc-300 mt-0.5">
                Escolha um título do catálogo para Quero Jogar.
              </p>
            </div>
            <div className="border-l-2 border-[#10B981] pl-3">
              <p className="font-hud-mono text-[10px] uppercase tracking-wider text-[#10B981]">
                02 // SESSÃO
              </p>
              <p className="text-xs text-zinc-300 mt-0.5">
                Registre o tempo jogado e promova para Jogando Agora.
              </p>
            </div>
            <div className="border-l-2 border-[#8B5CF6] pl-3">
              <p className="font-hud-mono text-[10px] uppercase tracking-wider text-[#8B5CF6]">
                03 // SAVE SLOT
              </p>
              <p className="text-xs text-zinc-300 mt-0.5">
                Deixe uma nota de até 140 caracteres de onde parou.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/catalogo"
              className="hud-cut-sm inline-flex items-center gap-2 border border-[#38BDF8]/60 bg-[#38BDF8]/20 hover:bg-[#38BDF8]/30 px-5 py-2.5 text-sm font-semibold text-white hud-glow-cyan transition-colors"
            >
              <Compass className="h-4 w-4 text-[#38BDF8]" />
              <span>Cadastrar meu primeiro jogo</span>
            </Link>
            <Link
              to="/perfil?aba=amigos"
              className="inline-flex items-center gap-2 rounded-sm border border-white/[0.1] bg-[#06070A] hover:border-white/25 px-5 py-2.5 text-sm font-medium text-zinc-200 transition-colors"
            >
              <Users className="h-4 w-4 text-[#8B5CF6]" />
              <span>Conhecer a comunidade</span>
            </Link>
          </div>

          {friends.length > 0 && (
            <div className="space-y-3 pt-2">
              <p className="font-hud-mono text-[10px] uppercase tracking-widest text-zinc-400">
                [ NA COMUNIDADE AGORA ]
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {friends.slice(0, 3).map((f) => (
                  <div
                    key={f.id}
                    className="rounded-sm border border-white/[0.08] bg-[#06070A]/80 p-3.5"
                  >
                    <p className="text-sm font-semibold text-zinc-100">
                      {f.displayName}
                    </p>
                    <p className="text-xs text-[#38BDF8] mt-0.5 font-medium">
                      {f.currentGameTitle}
                    </p>
                    <p className="text-xs text-zinc-400 mt-1">
                      {f.lastActivityText}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Seção 1: JOGANDO AGORA — Palco Principal Poster-First */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="font-hud-mono text-[10px] uppercase tracking-widest text-[#10B981]">
                  [ CAMPANHAS ATIVAS // CONTINUE DE ONDE PAROU ]
                </p>
                <div className="mt-0.5 flex items-center gap-2.5">
                  <h2 className="font-pixel text-2xl font-bold text-zinc-100">
                    Jogando
                  </h2>
                  <span className="font-hud-mono rounded-sm border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#10B981]">
                    JOGANDO AGORA ({playingNow.length})
                  </span>
                </div>
              </div>

              <Link
                to="/estante/jogando-agora"
                className="font-hud-mono inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-[#38BDF8] transition-colors"
              >
                <span>Abrir estante</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {playingNow.length === 0 ? (
              <div className="hud-panel rounded-sm p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-zinc-200">
                    Nenhuma campanha ativa no momento.
                  </p>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Escolha um jogo da sua fila abaixo ou adicione uma nova
                    campanha pelo catálogo.
                  </p>
                </div>
                <Link
                  to="/catalogo"
                  className="hud-cut-sm border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-4 py-2 text-xs font-semibold text-white hover:bg-[#38BDF8]/25"
                >
                  Explorar catálogo
                </Link>
              </div>
            ) : (
              <div
                className={`grid gap-5 ${
                  playingNow.length === 1
                    ? "grid-cols-1"
                    : "grid-cols-1 lg:grid-cols-2"
                }`}
              >
                {playingNow.map((entry) => {
                  const checkpoint = entry.lastCheckpointNote ?? entry.lastNote;
                  const isSpotlight = playingNow.length === 1;
                  return (
                    <article
                      key={entry.id}
                      className="hud-panel hud-brackets group relative overflow-hidden rounded-sm p-5 transition-colors hover:border-[#10B981]/45"
                    >
                      {entry.coverUrl && (
                        <>
                          <img
                            src={entry.coverUrl}
                            alt=""
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover blur-3xl opacity-20 saturate-150"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06070A]/92 via-[#06070A]/82 to-[#06070A]/94"
                          />
                        </>
                      )}

                      <div className="relative z-10 flex flex-col sm:flex-row gap-5 items-start">
                        {/* Poster dominante aspect-[3/4] */}
                        <div
                          className={`relative aspect-[3/4] shrink-0 overflow-hidden rounded-sm border border-white/15 bg-[#06070A] shadow-xl ${
                            isSpotlight ? "w-40 sm:w-44" : "w-32 sm:w-36"
                          }`}
                        >
                          <img
                            src={entry.coverUrl}
                            alt={entry.title}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#06070A] to-transparent"
                          />
                          <span className="font-hud-mono absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-sm border border-[#10B981]/40 bg-[#06070A]/90 px-2 py-0.5 text-[10px] font-semibold text-[#10B981] tabular-nums">
                            <Clock className="h-3 w-3" />
                            {entry.totalMinutes > 0
                              ? formatDurationCompact(entry.totalMinutes)
                              : "Sem sessões"}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1 flex flex-col justify-between gap-3.5 w-full">
                          <div>
                            <h3 className="font-pixel text-xl sm:text-2xl font-bold text-zinc-100 leading-tight">
                              {entry.title}
                            </h3>

                            <div className="font-hud-mono mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="rounded-sm border border-white/[0.1] bg-[#06070A]/85 px-2 py-0.5 text-[#38BDF8]">
                                {entry.platform}
                              </span>
                              {entry.genres[0] && (
                                <span className="rounded-sm border border-white/[0.08] bg-[#06070A]/75 px-2 py-0.5 text-zinc-300">
                                  {entry.genres.join(", ")}
                                </span>
                              )}
                              {entry.releaseYear > 0 && (
                                <span className="rounded-sm border border-white/[0.08] bg-[#06070A]/75 px-2 py-0.5 text-zinc-400">
                                  {entry.releaseYear}
                                </span>
                              )}
                              <span className="rounded-sm border border-white/[0.08] bg-[#06070A]/75 px-2 py-0.5 text-zinc-400 tabular-nums">
                                {entry.sessionCount}{" "}
                                {entry.sessionCount === 1
                                  ? "sessão"
                                  : "sessões"}
                              </span>
                            </div>
                          </div>

                          <div className="rounded-sm border border-white/[0.08] border-l-2 border-l-[#8B5CF6] bg-[#06070A]/80 px-3.5 py-2.5">
                            <div className="font-hud-mono mb-1 flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-400">
                              <BookmarkCheck className="h-3 w-3 text-[#8B5CF6]" />
                              <span>Save Slot // Último checkpoint</span>
                            </div>
                            {checkpoint ? (
                              <p className="line-clamp-2 text-xs leading-relaxed text-zinc-200">
                                “{checkpoint}”
                              </p>
                            ) : (
                              <p className="text-xs italic text-zinc-500">
                                Nenhum checkpoint salvo ainda.
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (onOpenLogSession) {
                                  onOpenLogSession(entry);
                                  return;
                                }
                                if (openSessionId === entry.id) {
                                  setOpenSessionId(null);
                                } else {
                                  setPct(String(entry.percentageReached));
                                  setOpenSessionId(entry.id);
                                }
                              }}
                              className="hud-cut-sm inline-flex items-center gap-1.5 border border-[#38BDF8]/55 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#38BDF8]/30 hud-glow-cyan"
                            >
                              <Play className="h-3.5 w-3.5 fill-current text-[#38BDF8]" />
                              <span>Registrar sessão</span>
                            </button>
                          </div>

                          {!onOpenLogSession && openSessionId === entry.id && (
                            <form
                              className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-3 border-t border-white/[0.08]"
                              onSubmit={async (e) => {
                                e.preventDefault();
                                await onRegisterSession(entry.id, {
                                  percentageReached: Math.max(
                                    0,
                                    Math.min(100, Number(pct) || 0)
                                  ),
                                  minutesPlayed: parseSessionMinutes(hours),
                                  note: note.trim().slice(0, 140) || null,
                                });
                                setHours("");
                                setNote("");
                                setOpenSessionId(null);
                              }}
                            >
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={pct}
                                onChange={(e) => setPct(e.target.value)}
                                placeholder="%"
                                className="rounded-sm bg-[#06070A] border border-white/[0.08] px-2.5 py-1.5 text-xs"
                              />
                              <input
                                type="text"
                                value={hours}
                                onChange={(e) => setHours(e.target.value)}
                                placeholder="Horas hoje"
                                className="rounded-sm bg-[#06070A] border border-white/[0.08] px-2.5 py-1.5 text-xs"
                              />
                              <input
                                type="text"
                                maxLength={140}
                                value={note}
                                onChange={(e) =>
                                  setNote(e.target.value.slice(0, 140))
                                }
                                placeholder="Checkpoint (140c)"
                                className="rounded-sm bg-[#06070A] border border-white/[0.08] px-2.5 py-1.5 text-xs"
                              />
                              <button
                                type="submit"
                                className="sm:col-span-3 rounded-sm bg-[#38BDF8]/20 border border-[#38BDF8]/40 py-1.5 text-xs font-semibold text-white"
                              >
                                Salvar
                              </button>
                            </form>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Seção 2: QUERO JOGAR — Estante Poster-First com capas */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="font-hud-mono text-[10px] uppercase tracking-widest text-[#38BDF8]">
                  [ PRÓXIMAS CAMPANHAS // BACKLOG ]
                </p>
                <h2 className="font-pixel mt-0.5 text-2xl font-bold text-zinc-100">
                  Quero Jogar
                </h2>
              </div>

              <Link
                to="/estante/quero-jogar"
                className="font-hud-mono inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-[#38BDF8] transition-colors"
              >
                <span>Ver fila completa</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {wantToPlay.length === 0 ? (
              <div className="hud-panel rounded-sm p-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-zinc-400">
                  Sua fila de Quero Jogar está vazia. Explore o catálogo para
                  salvar próximas campanhas.
                </p>
                <Link
                  to="/catalogo"
                  className="font-hud-mono rounded-sm border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-3 py-1.5 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/25"
                >
                  + Explorar catálogo
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {wantToPlay.slice(0, 5).map((entry) => (
                  <article
                    key={entry.id}
                    className="hud-panel group flex flex-col overflow-hidden rounded-sm transition-colors hover:border-[#38BDF8]/50"
                  >
                    {/* Capa dominante Poster-First */}
                    <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#06070A]">
                      <img
                        src={entry.coverUrl}
                        alt={entry.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#06070A] via-[#06070A]/75 to-transparent"
                      />
                      <div className="absolute inset-x-0 bottom-0 p-3">
                        <p className="font-pixel line-clamp-2 text-sm font-bold leading-snug text-zinc-100">
                          {entry.title}
                        </p>
                        <p className="font-hud-mono mt-0.5 truncate text-[10px] text-zinc-300">
                          {entry.platform}
                          {entry.releaseYear > 0
                            ? ` • ${entry.releaseYear}`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="p-2.5 bg-[#0D1017]">
                      {onOpenLogSession ? (
                        <button
                          type="button"
                          onClick={() => onOpenLogSession(entry)}
                          className="hud-cut-sm inline-flex w-full items-center justify-center gap-1.5 border border-[#38BDF8]/45 bg-[#38BDF8]/15 hover:bg-[#38BDF8]/25 px-2.5 py-1.5 text-[11px] font-semibold text-[#38BDF8] hover:text-white transition-colors"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          <span>Registrar sessão</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onStartGame(entry.id)}
                          className="hud-cut-sm inline-flex w-full items-center justify-center gap-1.5 border border-[#10B981]/45 bg-[#10B981]/15 hover:bg-[#10B981]/25 px-2.5 py-1.5 text-[11px] font-semibold text-[#10B981] hover:text-white transition-colors"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          <span>Começar</span>
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Seção 3: Descoberta & Comunidade (Recomendação Visual + Amigos) */}
          {(analytics.recommendation || friends.length > 0) && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {analytics.recommendation && (
                <div
                  className={`${
                    friends.length > 0 ? "lg:col-span-7" : "lg:col-span-12"
                  } hud-panel hud-brackets relative overflow-hidden rounded-sm border-[#8B5CF6]/30 p-5 flex flex-col sm:flex-row gap-5 items-start`}
                >
                  {analytics.recommendation.coverUrl && (
                    <>
                      <img
                        src={analytics.recommendation.coverUrl}
                        alt=""
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover blur-3xl opacity-20 saturate-150"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06070A]/92 via-[#06070A]/84 to-[#06070A]/94"
                      />
                    </>
                  )}

                  {analytics.recommendation.coverUrl && (
                    <div className="relative z-10 aspect-[3/4] w-28 sm:w-32 shrink-0 overflow-hidden rounded-sm border border-[#8B5CF6]/40 bg-[#06070A] shadow-lg">
                      <img
                        src={analytics.recommendation.coverUrl}
                        alt={analytics.recommendation.title}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}

                  <div className="relative z-10 flex-1 min-w-0 space-y-2.5">
                    <span className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#8B5CF6]">
                      <Sparkles className="h-3 w-3" />
                      Recomendado para você
                    </span>

                    <div>
                      <h2 className="font-pixel text-xl font-bold text-zinc-100 leading-tight">
                        {analytics.recommendation.title}
                      </h2>
                      <p className="font-hud-mono text-[11px] text-zinc-400 mt-0.5">
                        {analytics.recommendation.releaseYear} •{" "}
                        {analytics.recommendation.genre}
                      </p>
                    </div>

                    <p className="text-xs leading-relaxed text-zinc-300">
                      {analytics.recommendation.justification}
                    </p>

                    <div className="flex flex-wrap gap-1.5">
                      {analytics.recommendation.topGenres
                        .slice(0, 3)
                        .map((g) => (
                          <span
                            key={g}
                            className="font-hud-mono text-[10px] px-2 py-0.5 rounded-sm bg-[#06070A]/85 border border-white/[0.08] text-zinc-300"
                          >
                            {g}
                          </span>
                        ))}
                    </div>

                    <div className="pt-1">
                      {analytics.recommendation.isFromCatalog &&
                      analytics.recommendation.gameId ? (
                        <button
                          type="button"
                          onClick={() =>
                            onAddRecommendation(
                              analytics.recommendation!.gameId!
                            )
                          }
                          className="hud-cut-sm inline-flex items-center gap-1.5 border border-[#8B5CF6]/60 bg-[#8B5CF6]/25 hover:bg-[#8B5CF6]/35 px-4 py-2 text-xs font-semibold text-white transition-colors hud-glow-violet"
                        >
                          <Plus className="h-3.5 w-3.5 text-[#8B5CF6]" />
                          <span>Quero Jogar</span>
                        </button>
                      ) : (
                        <Link
                          to="/catalogo"
                          className="inline-flex items-center gap-1.5 rounded-sm border border-white/[0.1] bg-[#06070A] hover:border-white/25 px-4 py-2 text-xs font-semibold text-zinc-100 transition-colors"
                        >
                          <span>Ver catálogo</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {friends.length > 0 && (
                <div
                  className={`${
                    analytics.recommendation
                      ? "lg:col-span-5"
                      : "lg:col-span-12"
                  } hud-panel rounded-sm p-5 flex flex-col justify-between gap-4`}
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                      <p className="font-hud-mono text-[10px] font-semibold uppercase tracking-widest text-[#38BDF8]">
                        [ NA COMUNIDADE ]
                      </p>
                      <Link
                        to="/feed"
                        className="font-hud-mono inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-[#38BDF8] transition-colors"
                      >
                        <span>Ver feed</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>

                    <div className="space-y-2.5">
                      {friends.slice(0, 3).map((friend) => (
                        <div
                          key={friend.id}
                          className="flex items-start gap-3 rounded-sm border border-white/[0.07] bg-[#06070A]/75 p-2.5"
                        >
                          <span
                            className={`font-hud-mono h-8 w-8 shrink-0 rounded-sm bg-gradient-to-br ${
                              AVATAR_GRADIENTS[friend.avatarColor ?? "violet"]
                            } flex items-center justify-center text-xs font-bold text-white`}
                          >
                            {getAvatarInitials(friend.displayName)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <p className="truncate text-xs font-semibold text-zinc-100">
                                {friend.displayName}
                              </p>
                              <span className="font-hud-mono shrink-0 text-[10px] text-zinc-500">
                                @{friend.username}
                              </span>
                            </div>
                            <p className="truncate text-xs font-medium text-[#10B981] mt-0.5">
                              {friend.currentGameTitle}
                            </p>
                            <p className="truncate text-[11px] text-zinc-400">
                              {friend.lastActivityText}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Link
                    to="/perfil?aba=amigos"
                    className="font-hud-mono inline-flex items-center justify-center gap-1.5 rounded-sm border border-white/[0.08] bg-[#06070A] px-3 py-1.5 text-[11px] text-zinc-300 hover:border-[#38BDF8]/45 hover:text-[#38BDF8] transition-colors"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Gerenciar amigos</span>
                  </Link>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </motion.div>
  );
}
