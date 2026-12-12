import { Link, useSearchParams } from "react-router";
import { motion } from "motion/react";
import type {
  AnalyticsDto,
  FriendActivityDto,
  PlayerProfileDto,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../shared/api/types";
import { ShelfEntryCard } from "../../shared/ui/ShelfEntryCard";
import { ProfileFriendsTab } from "./components/ProfileFriendsTab";
import {
  ProfileHeaderCard,
  type UpdateProfilePayload,
} from "./components/ProfileHeaderCard";
import {
  ProfileOverviewBento,
  type ProfileShelfFilter,
} from "./components/ProfileOverviewBento";
import { ProfileSessionsTimeline } from "./components/ProfileSessionsTimeline";

export interface ProfilePageProps {
  player: PlayerProfileDto;
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  friends: FriendActivityDto[];
  onUpdateProfile: (payload: UpdateProfilePayload) => Promise<void>;
  onToggleFriend: (friendId: string, currentlyFriend: boolean) => Promise<void>;
  onStartGame: (entryId: string) => Promise<void>;
  onRegisterSession: (
    entryId: string,
    payload: {
      percentageReached: number;
      minutesPlayed: number | null;
      note: string | null;
    }
  ) => Promise<void>;
  onCompleteGame: (
    entryId: string,
    payload: {
      completedMainStory: boolean;
      completed100Percent: boolean;
      completionYear: number | null;
    }
  ) => Promise<void>;
  onMoveStatus: (
    entryId: string,
    status: Exclude<ShelfStatusSlug, "finalizados">
  ) => Promise<void>;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
}

const PROFILE_TABS = [
  { key: "geral", label: "Visão geral" },
  { key: "jogos", label: "Jogando & Fila" },
  { key: "sessoes", label: "Sessões" },
  { key: "amigos", label: "Amigos" },
] as const;

const SHELF_FILTERS: {
  key: ProfileShelfFilter;
  label: string;
  accentClass: string;
}[] = [
  {
    key: "todos",
    label: "Todos",
    accentClass: "border-[#38BDF8]/40 bg-[#38BDF8]/15",
  },
  {
    key: "jogando-agora",
    label: "Jogando Agora",
    accentClass: "border-[#10B981]/50 bg-[#10B981]/15",
  },
  {
    key: "quero-jogar",
    label: "Quero Jogar",
    accentClass: "border-[#38BDF8]/50 bg-[#38BDF8]/15",
  },
  {
    key: "finalizados",
    label: "Zerados",
    accentClass: "border-[#8B5CF6]/50 bg-[#8B5CF6]/15",
  },
];

function resolveShelfFilter(raw: string | null): ProfileShelfFilter {
  if (
    raw === "jogando-agora" ||
    raw === "quero-jogar" ||
    raw === "finalizados"
  ) {
    return raw;
  }
  return "todos";
}

export function ProfilePage({
  player,
  shelf,
  analytics,
  friends,
  onUpdateProfile,
  onToggleFriend,
  onRegisterSession,
  onCompleteGame,
  onMoveStatus,
  onOpenLogSession,
}: ProfilePageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("aba") ?? "geral";
  const shelfFilter = resolveShelfFilter(searchParams.get("status"));

  const activeGame =
    shelf.find((s) => s.status === "jogando-agora") ??
    shelf.find((s) => Boolean(s.coverUrl)) ??
    null;

  const nonDroppedShelf = shelf.filter((s) => s.status !== "abandonados");
  const filteredShelfEntries =
    shelfFilter === "todos"
      ? nonDroppedShelf
      : nonDroppedShelf.filter((s) => s.status === shelfFilter);

  const countByFilter = (filter: ProfileShelfFilter) =>
    filter === "todos"
      ? nonDroppedShelf.length
      : nonDroppedShelf.filter((s) => s.status === filter).length;

  const navigateToShelfFilter = (filter: ProfileShelfFilter) => {
    setSearchParams(
      filter === "todos" ? { aba: "jogos" } : { aba: "jogos", status: filter }
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="space-y-6"
    >
      {/* Gamer Card HUD com Ambient Cover Glow + Desenho de Controle Hover + Editor */}
      <ProfileHeaderCard
        player={player}
        activeGame={activeGame}
        dominantGenre={analytics.dominantGenre}
        onUpdateProfile={onUpdateProfile}
      />

      {/* Navegação de Abas HUD com layoutId */}
      <nav
        aria-label="Abas do perfil"
        className="inline-flex flex-wrap gap-1 rounded-sm border border-white/[0.08] bg-[#0D1017] p-1"
      >
        {PROFILE_TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() =>
                setSearchParams(tab.key === "geral" ? {} : { aba: tab.key })
              }
              className={`relative rounded-sm px-3.5 py-2 text-xs font-semibold transition-colors ${
                isActive ? "text-white" : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="profile-active-tab"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-sm border border-[#38BDF8]/40 bg-[#38BDF8]/15"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Conteúdo animado da aba ativa */}
      <motion.div
        key={`${activeTab}-${shelfFilter}`}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
      >
        {activeTab === "geral" && (
          <ProfileOverviewBento
            shelf={shelf}
            analytics={analytics}
            onOpenLogSession={onOpenLogSession}
            onRegisterSession={onRegisterSession}
            onGoToSessions={() => setSearchParams({ aba: "sessoes" })}
            onSelectShelfFilter={navigateToShelfFilter}
          />
        )}

        {activeTab === "jogos" && (
          <section className="space-y-5">
            {/* Filtros dinâmicos: Todos, Jogando Agora, Quero Jogar, Zerados */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div
                role="group"
                aria-label="Filtrar jogos do perfil"
                className="flex flex-wrap items-center gap-2"
              >
                {SHELF_FILTERS.map((filter) => {
                  const active = shelfFilter === filter.key;
                  const count = countByFilter(filter.key);
                  return (
                    <button
                      key={filter.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => navigateToShelfFilter(filter.key)}
                      className={`relative inline-flex items-center gap-2 rounded-sm border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? "border-transparent text-white"
                          : "border-white/[0.08] bg-[#0D1017] text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="profile-shelf-filter"
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 32,
                          }}
                          className={`absolute inset-0 rounded-sm border ${filter.accentClass}`}
                        />
                      )}
                      <span className="relative z-10">{filter.label}</span>
                      <span className="font-hud-mono relative z-10 rounded-sm bg-white/[0.08] px-1.5 py-0.5 text-[10px] tabular-nums text-zinc-200">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <Link
                to="/catalogo"
                className="font-hud-mono text-[11px] uppercase tracking-wider text-zinc-400 hover:text-[#38BDF8] transition-colors"
              >
                + Adicionar jogo
              </Link>
            </div>

            {filteredShelfEntries.length === 0 ? (
              <div className="hud-panel hud-brackets rounded-sm p-8 text-center space-y-3">
                <p className="text-sm font-medium text-zinc-200">
                  Nenhuma campanha encontrada neste filtro.
                </p>
                <Link
                  to="/catalogo"
                  className="hud-cut-sm inline-block border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-white hover:bg-[#38BDF8]/30"
                >
                  Explorar catálogo
                </Link>
              </div>
            ) : (
              <div
                data-testid="profile-shelf-grid"
                className={`grid gap-5 ${
                  shelfFilter === "jogando-agora"
                    ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                    : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
                }`}
              >
                {filteredShelfEntries.map((entry) => (
                  <ShelfEntryCard
                    key={entry.id}
                    entry={entry}
                    todayDate={analytics.todayDate}
                    onRegisterSession={onRegisterSession}
                    onCompleteGame={onCompleteGame}
                    onMoveStatus={onMoveStatus}
                    onOpenLogSession={onOpenLogSession}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "sessoes" && (
          <ProfileSessionsTimeline
            sessions={analytics.recentSessions}
            shelf={shelf}
            todayDate={analytics.todayDate}
          />
        )}

        {activeTab === "amigos" && (
          <ProfileFriendsTab friends={friends} onToggleFriend={onToggleFriend} />
        )}
      </motion.div>
    </motion.div>
  );
}
