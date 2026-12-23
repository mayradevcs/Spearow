import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, ArrowRight, Gamepad2, Play } from "lucide-react";
import type { FriendActivityDto, ShelfEntryDto } from "../../../shared/api/types";
import { ProfileFriendsCard } from "./ProfileFriendsCard";

export interface ProfileWantToPlayBoxProps {
  wantToPlayList: ShelfEntryDto[];
  showViewAllLink?: boolean;
  isLoading?: boolean;
  onStartGame?: (entryId: string) => Promise<void>;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
  className?: string;
}

export function ProfileWantToPlayBox({
  wantToPlayList,
  showViewAllLink = true,
  isLoading = false,
  onStartGame,
  onOpenCampaignDrawer,
  className = "",
}: ProfileWantToPlayBoxProps) {
  const [startingEntryId, setStartingEntryId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollState, setScrollState] = useState({ canPrev: false, canNext: false });

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const canPrev = el.scrollLeft > 1;
    const canNext = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setScrollState((s) =>
      s.canPrev === canPrev && s.canNext === canNext ? s : { canPrev, canNext }
    );
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScrollState();
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateScrollState, wantToPlayList.length]);

  const scrollByPage = (direction: 1 | -1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <section
      data-testid="profile-want-to-play-box"
      className={`flex flex-col justify-between gap-4 ${className}`}
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-hud-mono text-xs font-semibold uppercase tracking-wider text-slate-400">
              # BACKLOG
            </p>
            <h2 className="text-2xl font-bold text-zinc-100">
              Quero Jogar ({wantToPlayList.length})
            </h2>
          </div>
          <div className="flex items-center gap-3">
            {(scrollState.canPrev || scrollState.canNext) && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Jogos anteriores do backlog"
                  title="Jogos anteriores"
                  disabled={!scrollState.canPrev}
                  onClick={() => scrollByPage(-1)}
                  className="rounded p-1 text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Próximos jogos do backlog"
                  title="Próximos jogos"
                  disabled={!scrollState.canNext}
                  onClick={() => scrollByPage(1)}
                  className="rounded p-1 text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
            {showViewAllLink && (
              <Link
                to="/estante/quero-jogar"
                className="font-hud-mono inline-flex items-center gap-1 text-xs text-[#38BDF8] hover:underline"
              >
                <span>Ver todos</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>
        </div>

        {isLoading ? (
          <p className="font-mono font-hud-mono text-xs uppercase tracking-wider text-zinc-400">
            Carregando...
          </p>
        ) : wantToPlayList.length === 0 ? (
          <p className="font-mono font-hud-mono text-xs uppercase tracking-wider text-zinc-400">
            NENHUM JOGO NA FILA
          </p>
        ) : (
          <div
            ref={scrollRef}
            onScroll={updateScrollState}
            className="flex gap-4 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {wantToPlayList.map((entry) => (
              <div key={entry.id} className="w-28 shrink-0 sm:w-32">
                <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-[#161C2B] ring-1 ring-white/[0.08]">
                  {onOpenCampaignDrawer ? (
                    <button
                      type="button"
                      onClick={() => onOpenCampaignDrawer(entry)}
                      aria-label={`Ver save slots de ${entry.title}`}
                      className="block h-full w-full cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                    >
                      {entry.coverUrl ? (
                        <img
                          src={entry.coverUrl}
                          alt={entry.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-zinc-500">
                          <Gamepad2 className="h-5 w-5" />
                        </div>
                      )}
                    </button>
                  ) : entry.coverUrl ? (
                    <img
                      src={entry.coverUrl}
                      alt={entry.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-zinc-500">
                      <Gamepad2 className="h-5 w-5" />
                    </div>
                  )}
                </div>
                <p
                  title={entry.title}
                  className="mt-1.5 truncate text-xs font-semibold text-zinc-100"
                >
                  {entry.title}
                </p>
                <p className="font-hud-mono mt-0.5 truncate text-[10px] text-slate-400">
                  {[entry.platform, entry.releaseYear > 0 ? entry.releaseYear : null]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {onStartGame && (
                  <button
                    type="button"
                    disabled={startingEntryId === entry.id}
                    onClick={async () => {
                      setStartingEntryId(entry.id);
                      try {
                        await onStartGame(entry.id);
                      } finally {
                        setStartingEntryId(null);
                      }
                    }}
                    className="font-hud-mono mt-1.5 inline-flex items-center gap-1 rounded-md border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-1 text-[10px] font-semibold text-[#34D399] transition-colors hover:bg-[#10B981]/20 disabled:opacity-50"
                  >
                    <Play className="h-2.5 w-2.5 fill-current" />
                    <span>Iniciar</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export interface ProfileShelfHighlightsProps {
  wantToPlayList: ShelfEntryDto[];
  friends: FriendActivityDto[];
  onToggleFriend: (friendId: string, currentlyFriend: boolean) => Promise<void>;
  onAcceptFriendRequest?: (
    requestId: string,
    targetUsername?: string
  ) => Promise<void>;
  onCancelOrDeclineFriendRequest?: (
    requestId: string,
    targetUsername?: string
  ) => Promise<void>;
  onStartGame?: (entryId: string) => Promise<void>;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
}

export function ProfileShelfHighlights({
  wantToPlayList,
  friends,
  onToggleFriend,
  onAcceptFriendRequest,
  onCancelOrDeclineFriendRequest,
  onStartGame,
  onOpenCampaignDrawer,
}: ProfileShelfHighlightsProps) {
  return (
    <div
      data-testid="bento-shelf-highlights"
      className="lg:col-span-12 grid grid-cols-1 gap-x-10 gap-y-8 border-t border-white/[0.06] pt-6 items-start lg:grid-cols-12"
    >
      <ProfileWantToPlayBox
        wantToPlayList={wantToPlayList}
        onStartGame={onStartGame}
        onOpenCampaignDrawer={onOpenCampaignDrawer}
        className="lg:col-span-8"
      />

      <div className="lg:col-span-4">
        <ProfileFriendsCard
          friends={friends}
          onToggleFriend={onToggleFriend}
          onAcceptFriendRequest={onAcceptFriendRequest}
          onCancelOrDeclineFriendRequest={onCancelOrDeclineFriendRequest}
        />
      </div>
    </div>
  );
}
