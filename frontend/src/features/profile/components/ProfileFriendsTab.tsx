import { useMemo, useState } from "react";
import { Bookmark, Gamepad2, Search } from "lucide-react";
import type { AvatarColor, FriendActivityDto } from "../../../shared/api/types";
import { getAvatarInitials } from "../../../shared/lib/formatters";

const AVATAR_GRADIENTS: Record<AvatarColor, string> = {
  violet: "from-[#8B5CF6] to-purple-700 border-[#8B5CF6]/55",
  fuchsia: "from-fuchsia-500 to-pink-700 border-fuchsia-400/55",
  indigo: "from-[#38BDF8] to-indigo-700 border-[#38BDF8]/55",
  emerald: "from-[#10B981] to-teal-700 border-[#10B981]/55",
  amber: "from-amber-400 to-orange-600 border-amber-400/55",
  rose: "from-rose-500 to-red-700 border-rose-400/55",
};

export interface ProfileFriendsTabProps {
  friends: FriendActivityDto[];
  onToggleFriend: (friendId: string, currentlyFriend: boolean) => Promise<void>;
}

function FriendCard({
  friend,
  onToggleFriend,
}: {
  friend: FriendActivityDto;
  onToggleFriend: (friendId: string, currentlyFriend: boolean) => Promise<void>;
}) {
  const frameClass = AVATAR_GRADIENTS[friend.avatarColor ?? "violet"];

  return (
    <article className="hud-panel rounded-sm p-4 space-y-3 transition-colors hover:border-[#38BDF8]/40">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`font-pixel h-11 w-11 shrink-0 rounded-sm border-2 bg-gradient-to-br ${frameClass} flex items-center justify-center text-sm font-bold text-white shadow-sm`}
          >
            {getAvatarInitials(friend.displayName)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-zinc-100">
              {friend.displayName}
            </p>
            <p className="font-hud-mono truncate text-xs text-zinc-400">
              @{friend.username}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void onToggleFriend(friend.id, friend.isFriend)}
          className={`font-hud-mono shrink-0 rounded-sm border px-3 py-1 text-xs font-semibold transition-colors ${
            friend.isFriend
              ? "border-white/[0.1] bg-[#06070A] text-zinc-200 hover:border-rose-500/40 hover:text-rose-200"
              : "border-[#38BDF8]/50 bg-[#38BDF8]/20 text-white hover:bg-[#38BDF8]/30"
          }`}
        >
          {friend.isFriend ? "Amigo" : "Adicionar"}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-[#10B981]/35 bg-[#10B981]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#10B981]">
          <Gamepad2 className="h-3 w-3" />
          {friend.currentGameTitle}
        </span>
        {friend.currentGameGenre && (
          <span className="font-hud-mono rounded-sm border border-white/[0.08] bg-[#06070A] px-2 py-0.5 text-[10px] text-zinc-400">
            {friend.currentGameGenre}
          </span>
        )}
      </div>

      {friend.lastActivityText && (
        <div className="flex items-start gap-2 rounded-sm border border-white/[0.08] border-l-2 border-l-[#8B5CF6] bg-[#06070A]/80 px-3 py-2">
          <Bookmark className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />
          <p className="text-xs text-zinc-300">{friend.lastActivityText}</p>
        </div>
      )}
    </article>
  );
}

export function ProfileFriendsTab({
  friends,
  onToggleFriend,
}: ProfileFriendsTabProps) {
  const [query, setQuery] = useState("");

  const normalizedQuery = query.trim().toLowerCase();
  const filteredFriends = useMemo(() => {
    if (!normalizedQuery) return friends;
    return friends.filter(
      (f) =>
        f.displayName.toLowerCase().includes(normalizedQuery) ||
        f.username.toLowerCase().includes(normalizedQuery) ||
        f.currentGameTitle.toLowerCase().includes(normalizedQuery)
    );
  }, [friends, normalizedQuery]);

  const connectedFriends = filteredFriends.filter((f) => f.isFriend);
  const discoverFriends = filteredFriends.filter((f) => !f.isFriend);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-hud-mono text-[11px] uppercase tracking-widest text-[#38BDF8]">
            [ COMUNIDADE // SQUAD ]
          </p>
          <h2 className="font-pixel text-lg font-bold text-zinc-100">Amigos</h2>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            type="search"
            aria-label="Filtrar jogadores"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar jogador ou jogo..."
            className="w-full rounded-sm border border-white/[0.08] bg-[#0D1017] py-1.5 pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-3">
        {connectedFriends.length === 0 ? (
          <p className="text-xs text-zinc-400">
            {normalizedQuery
              ? "Nenhum amigo encontrado para essa busca."
              : "Você ainda não adicionou amigos na comunidade."}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {connectedFriends.map((f) => (
              <FriendCard
                key={f.id}
                friend={f}
                onToggleFriend={onToggleFriend}
              />
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="font-pixel text-lg font-bold text-zinc-100">
          Descobrir na comunidade
        </h2>
        {discoverFriends.length === 0 ? (
          <p className="text-xs text-zinc-400">
            Nenhum jogador encontrado na comunidade para essa busca.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {discoverFriends.map((f) => (
              <FriendCard
                key={f.id}
                friend={f}
                onToggleFriend={onToggleFriend}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
