import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Gamepad2, Search, Users } from "lucide-react";
import { buildProfilePath } from "../../../app/routes/paths";
import type { PublicProfileFriendDto } from "../../../shared/api/types";
import { getAvatarInitials } from "../../../shared/lib/formatters";
import { FriendshipActionControl } from "./FriendshipActionControl";

export interface PublicProfileFriendsViewProps {
  friends: PublicProfileFriendDto[];
  totalFriends: number;
  isLoading?: boolean;
  username: string;
  currentUserId?: string | null;
}

export function PublicProfileFriendsView({
  friends,
  totalFriends,
  isLoading = false,
  username,
  currentUserId,
}: PublicProfileFriendsViewProps) {
  const [query, setQuery] = useState("");

  const filteredFriends = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return friends;
    return friends.filter(
      (friend) =>
        friend.displayName.toLowerCase().includes(normalized) ||
        friend.username.toLowerCase().includes(normalized) ||
        (friend.playingNowTitle ?? "").toLowerCase().includes(normalized)
    );
  }, [friends, query]);

  if (isLoading) {
    return (
      <div className="rounded-[2px] border border-white/[0.08] bg-[#111622] p-8 text-center">
        <p className="font-hud-mono text-xs uppercase tracking-wider text-zinc-400">
          Carregando amigos de @{username}...
        </p>
      </div>
    );
  }

  return (
    <section data-testid="public-profile-friends" className="space-y-4">
      <div className="flex flex-col gap-3 rounded-[2px] border border-white/[0.08] bg-[#111622] p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <Users className="h-4 w-4 text-[#38BDF8]" />
          <p className="font-hud-mono text-xs font-semibold uppercase tracking-wider text-zinc-200 tabular-nums">
            Amigos de @{username} ({totalFriends})
          </p>
        </div>

        <div className="relative w-full sm:w-60">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            type="search"
            aria-label="Filtrar amigos do perfil"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar amigo..."
            className="w-full rounded-[2px] border border-white/[0.08] bg-[#0B0F17] py-1.5 pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
          />
        </div>
      </div>

      {filteredFriends.length === 0 ? (
        <div className="rounded-[2px] border border-white/[0.08] bg-[#111622] p-8 text-center">
          <p className="text-sm text-zinc-300">
            {query.trim()
              ? "Nenhum amigo encontrado para essa busca."
              : "Este jogador ainda não possui amigos adicionados."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredFriends.map((friend) => {
            const isSelf = Boolean(currentUserId && friend.id === currentUserId);
            const subtitle = friend.playingNowTitle
              ? `Jogando: ${friend.playingNowTitle}`
              : friend.favoritePlatform
                ? `Plataforma: ${friend.favoritePlatform}`
                : "Membro Spearow";

            return (
              <article
                key={friend.id}
                className="flex items-center justify-between gap-3 rounded-[2px] border border-white/[0.08] bg-[#111622] p-3.5"
              >
                <Link
                  to={buildProfilePath(friend.username)}
                  className="group flex min-w-0 flex-1 items-center gap-3 focus:outline-none"
                >
                  {friend.avatarUrl ? (
                    <img
                      src={friend.avatarUrl}
                      alt={friend.displayName}
                      className="h-10 w-10 shrink-0 rounded-[2px] border border-white/10 bg-[#0B0F17] object-cover"
                    />
                  ) : (
                    <div className="font-hud-mono flex h-10 w-10 shrink-0 items-center justify-center rounded-[2px] border border-white/10 bg-[#161C2B] text-xs font-bold text-[#7DD3FC]">
                      {getAvatarInitials(friend.displayName)}
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-baseline gap-1.5">
                      <p className="truncate text-sm font-semibold text-zinc-100 transition-colors group-hover:text-[#38BDF8]">
                        {friend.displayName}
                      </p>
                      <span className="font-hud-mono truncate text-[11px] text-zinc-500">
                        @{friend.username}
                      </span>
                    </div>
                    <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-zinc-400">
                      <Gamepad2 className="h-3 w-3 shrink-0 text-[#38BDF8]" />
                      <span className="truncate">{subtitle}</span>
                    </p>
                  </div>
                </Link>

                {isSelf ? (
                  <span className="font-hud-mono shrink-0 rounded-[2px] border border-white/[0.1] bg-[#161C2B] px-2.5 py-1 text-[10px] uppercase tracking-wider text-zinc-300">
                    Você
                  </span>
                ) : (
                  <FriendshipActionControl
                    targetUserId={friend.id}
                    targetUsername={friend.username}
                    friendshipStatus={friend.friendshipStatus}
                    friendshipId={friend.friendshipId}
                    compact
                  />
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
