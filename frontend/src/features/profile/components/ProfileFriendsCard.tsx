import { useMemo, useState } from "react";
import { Gamepad2, Search, UserPlus, Users } from "lucide-react";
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

export interface ProfileFriendsCardProps {
  friends: FriendActivityDto[];
  onToggleFriend: (friendId: string, currentlyFriend: boolean) => Promise<void>;
}

function FriendRow({
  friend,
  onToggleFriend,
}: {
  friend: FriendActivityDto;
  onToggleFriend: (friendId: string, currentlyFriend: boolean) => Promise<void>;
}) {
  const frameClass = AVATAR_GRADIENTS[friend.avatarColor ?? "violet"];

  return (
    <article className="flex items-center justify-between gap-3 border-b border-white/[0.05] py-2.5 last:border-b-0">
      <div className="flex min-w-0 items-center gap-3">
        <div
          className={`font-hud-mono flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-gradient-to-br ${frameClass} text-xs font-bold text-white`}
        >
          {getAvatarInitials(friend.displayName)}
        </div>
        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5">
            <p className="truncate text-sm font-semibold text-zinc-100">
              {friend.displayName}
            </p>
            <span className="font-hud-mono truncate text-[11px] text-zinc-500">
              @{friend.username}
            </span>
          </div>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-zinc-300">
            <Gamepad2 className="h-3 w-3 shrink-0 text-[#38BDF8]" />
            <span className="truncate">{friend.currentGameTitle}</span>
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => void onToggleFriend(friend.id, friend.isFriend)}
        className={`font-hud-mono shrink-0 rounded-sm border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
          friend.isFriend
            ? "border-white/[0.1] bg-[#06070A] text-zinc-300 hover:border-rose-500/40 hover:text-rose-200"
            : "border-[#38BDF8]/50 bg-[#38BDF8]/20 text-white hover:bg-[#38BDF8]/30"
        }`}
      >
        {friend.isFriend ? "Amigo" : "Adicionar"}
      </button>
    </article>
  );
}

export function ProfileFriendsCard({
  friends,
  onToggleFriend,
}: ProfileFriendsCardProps) {
  const [query, setQuery] = useState("");
  const [showDiscover, setShowDiscover] = useState(false);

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

  const totalConnectedCount = friends.filter((f) => f.isFriend).length;
  const connectedFriends = filteredFriends.filter((f) => f.isFriend);
  const discoverFriends = filteredFriends.filter((f) => !f.isFriend);
  const shouldShowDiscover = showDiscover || normalizedQuery.length > 0;

  return (
    <section
      id="amigos"
      data-testid="bento-friends"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Users className="h-4 w-4 text-[#38BDF8]" />
          <div>
            <p className="font-hud-mono text-xs font-semibold uppercase tracking-wider text-slate-400">
              COMUNIDADE
            </p>
            <h2 className="text-lg font-bold text-zinc-100">
              Amigos ({totalConnectedCount})
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-56">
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

          {discoverFriends.length > 0 && !normalizedQuery && (
            <button
              type="button"
              onClick={() => setShowDiscover((prev) => !prev)}
              className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-white/[0.1] bg-[#0D1017] px-3 py-1.5 text-[11px] text-zinc-300 transition-colors hover:border-[#38BDF8]/50 hover:text-[#38BDF8]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>
                {showDiscover
                  ? "Ocultar comunidade"
                  : `Descobrir (${discoverFriends.length})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {connectedFriends.length === 0 ? (
        <p className="text-xs text-zinc-400">
          {normalizedQuery
            ? "Nenhum amigo encontrado para essa busca."
            : "Você ainda não adicionou amigos na comunidade."}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-1">
          {connectedFriends.map((friend) => (
            <FriendRow
              key={friend.id}
              friend={friend}
              onToggleFriend={onToggleFriend}
            />
          ))}
        </div>
      )}

      {shouldShowDiscover && discoverFriends.length > 0 && (
        <div className="space-y-2.5 border-t border-white/[0.06] pt-3.5">
          <p className="font-hud-mono text-[10px] uppercase tracking-widest text-zinc-400">
            Descobrir na comunidade
          </p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-1">
            {discoverFriends.map((friend) => (
              <FriendRow
                key={friend.id}
                friend={friend}
                onToggleFriend={onToggleFriend}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
