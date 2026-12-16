import { useState } from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
import {
  ArrowRight,
  Check,
  Clock,
  Plus,
  Radio,
  Sparkles,
  Users,
} from "lucide-react";
import type {
  AvatarColor,
  FriendActivityDto,
  RecommendationDto,
} from "../../../shared/api/types";
import {
  formatDurationCompact,
  getAvatarInitials,
} from "../../../shared/lib/formatters";

export interface HomeDiscoveryCommunityProps {
  recommendation: RecommendationDto | null;
  friends: FriendActivityDto[];
  onAddRecommendation: (gameId: string) => Promise<void>;
}

const AVATAR_GRADIENTS: Record<AvatarColor, string> = {
  violet: "from-[#8B5CF6] to-purple-700",
  fuchsia: "from-fuchsia-500 to-pink-700",
  indigo: "from-[#38BDF8] to-indigo-700",
  emerald: "from-[#10B981] to-teal-700",
  amber: "from-amber-400 to-orange-600",
  rose: "from-rose-500 to-red-700",
};

type CommunityFilter = "todos" | "hoje";

export function HomeDiscoveryCommunity({
  recommendation,
  friends,
  onAddRecommendation,
}: HomeDiscoveryCommunityProps) {
  const [addingRec, setAddingRec] = useState(false);
  const [addedRecId, setAddedRecId] = useState<string | null>(null);
  const [communityFilter, setCommunityFilter] =
    useState<CommunityFilter>("todos");

  if (!recommendation && friends.length === 0) {
    return null;
  }

  const activeTodayFriends = friends.filter((f) => f.todayMinutes > 0);
  const displayedFriends =
    communityFilter === "hoje" ? activeTodayFriends : friends;

  const isAdded =
    recommendation?.gameId != null && addedRecId === recommendation.gameId;

  return (
    <section
      data-testid="home-discovery-community"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5"
    >
      {/* Recommendation Spotlight */}
      {recommendation && (
        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.2 }}
          className={`${
            friends.length > 0 ? "lg:col-span-7" : "lg:col-span-12"
          } hud-panel hud-brackets relative overflow-hidden rounded-sm border-[#8B5CF6]/35 p-5 sm:p-6 flex flex-col sm:flex-row gap-5 items-start`}
        >
          {recommendation.coverUrl && (
            <>
              <img
                src={recommendation.coverUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover blur-3xl opacity-22 saturate-150"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06070A]/92 via-[#06070A]/84 to-[#06070A]/94"
              />
            </>
          )}

          {recommendation.coverUrl && (
            <div className="relative z-10 aspect-[3/4] w-32 sm:w-36 shrink-0 overflow-hidden rounded-sm border border-[#8B5CF6]/45 bg-[#06070A] shadow-xl">
              <img
                src={recommendation.coverUrl}
                alt={recommendation.title}
                className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
              />
            </div>
          )}

          <div className="relative z-10 flex-1 min-w-0 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <span className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-[#D8B4FE]">
                <Sparkles className="h-3 w-3 text-[#C084FC]" />
                <span>Recomendado para você</span>
              </span>

              <div>
                <h2 className="font-pixel text-2xl font-bold text-zinc-100 leading-tight">
                  {recommendation.title}
                </h2>
                <p className="font-hud-mono text-[11px] text-zinc-400 mt-0.5">
                  {recommendation.releaseYear} • {recommendation.genre}
                </p>
              </div>

              <p className="text-xs sm:text-[13px] leading-relaxed text-zinc-300">
                {recommendation.justification}
              </p>

              {recommendation.topGenres.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {recommendation.topGenres.slice(0, 3).map((genre) => (
                    <span
                      key={genre}
                      className="font-hud-mono text-[10px] px-2 py-0.5 rounded-sm bg-[#06070A]/85 border border-white/[0.1] text-zinc-300"
                    >
                      #{genre}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {recommendation.isFromCatalog && recommendation.gameId ? (
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  disabled={addingRec || isAdded}
                  onClick={async () => {
                    if (!recommendation.gameId) return;
                    setAddingRec(true);
                    try {
                      await onAddRecommendation(recommendation.gameId);
                      setAddedRecId(recommendation.gameId);
                    } finally {
                      setAddingRec(false);
                    }
                  }}
                  className={`hud-cut-sm inline-flex items-center gap-1.5 border px-4 py-2 text-xs font-semibold transition-colors ${
                    isAdded
                      ? "border-[#10B981]/60 bg-[#10B981]/20 text-[#6EE7B7]"
                      : "border-[#8B5CF6]/65 bg-[#8B5CF6]/25 hover:bg-[#8B5CF6]/35 text-white hud-glow-violet"
                  }`}
                >
                  {isAdded ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#10B981]" />
                      <span>Na sua fila!</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5 text-[#C4B5FD]" />
                      <span>
                        {addingRec ? "Adicionando..." : "Adicionar a Quero Jogar"}
                      </span>
                    </>
                  )}
                </motion.button>
              ) : (
                <Link
                  to="/catalogo"
                  className="inline-flex items-center gap-1.5 rounded-sm border border-white/[0.1] bg-[#06070A] hover:border-white/25 px-4 py-2 text-xs font-semibold text-zinc-100 transition-colors"
                >
                  <span>Ver catálogo</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}

              <Link
                to="/catalogo"
                className="font-hud-mono inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-[#38BDF8] transition-colors"
              >
                <span>Mais descobertas</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </motion.div>
      )}

      {/* Community Pulse */}
      {friends.length > 0 && (
        <div
          className={`${
            recommendation ? "lg:col-span-5" : "lg:col-span-12"
          } hud-panel rounded-sm p-5 flex flex-col justify-between gap-4`}
        >
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <Radio className="h-3.5 w-3.5 text-[#38BDF8]" />
                <p className="font-hud-mono text-[10px] font-semibold uppercase tracking-widest text-[#38BDF8]">
                  [ NA COMUNIDADE ]
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCommunityFilter("todos")}
                  className={`font-hud-mono rounded-sm border px-2 py-0.5 text-[10px] transition-colors ${
                    communityFilter === "todos"
                      ? "border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#7DD3FC]"
                      : "border-white/[0.08] bg-[#06070A] text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Todos ({friends.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCommunityFilter("hoje")}
                  className={`font-hud-mono rounded-sm border px-2 py-0.5 text-[10px] transition-colors ${
                    communityFilter === "hoje"
                      ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#6EE7B7]"
                      : "border-white/[0.08] bg-[#06070A] text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Hoje ({activeTodayFriends.length})
                </button>
              </div>
            </div>

            {displayedFriends.length === 0 ? (
              <div className="rounded-sm border border-dashed border-white/[0.08] bg-[#06070A]/60 p-4 text-center">
                <p className="text-xs text-zinc-400">
                  Nenhum amigo registrou sessão hoje ainda.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {displayedFriends.slice(0, 4).map((friend) => {
                  const playedToday = friend.todayMinutes > 0;
                  return (
                    <motion.div
                      key={friend.id}
                      whileHover={{ x: 2 }}
                      transition={{ duration: 0.15 }}
                      className="flex items-start gap-3 rounded-sm border border-white/[0.07] bg-[#06070A]/80 p-2.5 transition-colors hover:border-white/20"
                    >
                      <div className="relative shrink-0">
                        <span
                          className={`font-hud-mono h-9 w-9 rounded-sm bg-gradient-to-br ${
                            AVATAR_GRADIENTS[friend.avatarColor ?? "violet"]
                          } flex items-center justify-center text-xs font-bold text-white`}
                        >
                          {getAvatarInitials(friend.displayName)}
                        </span>
                        {playedToday && (
                          <span
                            title="Jogou hoje"
                            className="absolute -right-1 -top-1 flex h-2.5 w-2.5"
                          >
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-75" />
                            <span className="relative inline-flex h-2.5 w-2.5 rounded-full border border-[#06070A] bg-[#10B981]" />
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate text-xs font-semibold text-zinc-100">
                            {friend.displayName}
                          </p>
                          <span className="font-hud-mono shrink-0 text-[10px] text-zinc-500">
                            @{friend.username}
                          </span>
                        </div>

                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-medium text-[#10B981]">
                            {friend.currentGameTitle}
                          </p>
                          {playedToday && (
                            <span className="font-hud-mono shrink-0 inline-flex items-center gap-0.5 text-[10px] text-[#7DD3FC] tabular-nums">
                              <Clock className="h-2.5 w-2.5" />
                              {formatDurationCompact(friend.todayMinutes)}
                            </span>
                          )}
                        </div>

                        <p className="truncate text-[11px] text-zinc-400">
                          {friend.lastActivityText}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/feed"
              className="font-hud-mono inline-flex items-center justify-center gap-1.5 rounded-sm border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-3 py-1.5 text-[11px] font-medium text-[#7DD3FC] hover:bg-[#38BDF8]/20 hover:text-white transition-colors"
            >
              <span>Abrir feed</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
            <Link
              to="/perfil?aba=amigos"
              className="font-hud-mono inline-flex items-center justify-center gap-1.5 rounded-sm border border-white/[0.08] bg-[#06070A] px-3 py-1.5 text-[11px] text-zinc-300 hover:border-[#8B5CF6]/45 hover:text-white transition-colors"
            >
              <Users className="h-3.5 w-3.5" />
              <span>Amigos</span>
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
