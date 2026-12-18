import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Play } from "lucide-react";
import type { FriendActivityDto, ShelfEntryDto } from "../../../shared/api/types";
import { ProfileFriendsCard } from "./ProfileFriendsCard";

export interface ProfileShelfHighlightsProps {
  wantToPlayList: ShelfEntryDto[];
  friends: FriendActivityDto[];
  onToggleFriend: (friendId: string, currentlyFriend: boolean) => Promise<void>;
  onStartGame?: (entryId: string) => Promise<void>;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
}

export function ProfileShelfHighlights({
  wantToPlayList,
  friends,
  onToggleFriend,
  onStartGame,
  onOpenCampaignDrawer,
}: ProfileShelfHighlightsProps) {
  const [startingEntryId, setStartingEntryId] = useState<string | null>(null);

  return (
    <div
      data-testid="bento-shelf-highlights"
      className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-2 gap-x-10 gap-y-8 border-t border-white/[0.06] pt-6 items-start"
    >
      <section className="flex flex-col justify-between gap-4">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-hud-mono text-xs font-semibold uppercase tracking-wider text-slate-400">
                BACKLOG
              </p>
              <h2 className="text-lg font-bold text-zinc-100">
                Quero Jogar ({wantToPlayList.length})
              </h2>
            </div>
            <Link
              to="/estante/quero-jogar"
              className="font-hud-mono inline-flex items-center gap-1 text-xs text-[#38BDF8] hover:underline"
            >
              <span>Ver todos</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {wantToPlayList.length === 0 ? (
            <p className="text-xs text-zinc-400">
              Nenhum jogo na fila de Quero Jogar ainda.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {wantToPlayList.slice(0, 4).map((entry) => (
                <div
                  key={entry.id}
                  className="group relative rounded-md bg-[#161C2B] overflow-hidden transition-colors"
                >
                  <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#161C2B]">
                    <button
                      type="button"
                      onClick={() => onOpenCampaignDrawer?.(entry)}
                      aria-label={`Ver save slots de ${entry.title}`}
                      className="block h-full w-full cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                    >
                      <img
                        src={entry.coverUrl}
                        alt={entry.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </button>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#06070A] via-[#06070A]/70 to-transparent"
                    />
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
                        className="font-hud-mono absolute top-1.5 right-1.5 inline-flex items-center gap-1 rounded-sm border border-[#10B981]/60 bg-[#06070A]/90 px-2 py-1 text-[10px] font-semibold text-[#10B981] opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 hover:bg-[#10B981]/20"
                      >
                        <Play className="h-2.5 w-2.5 fill-current" />
                        <span>Iniciar</span>
                      </button>
                    )}
                    <p className="pointer-events-none absolute inset-x-2 bottom-2 truncate text-[11px] font-semibold text-zinc-100">
                      {entry.title}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <ProfileFriendsCard friends={friends} onToggleFriend={onToggleFriend} />
    </div>
  );
}
