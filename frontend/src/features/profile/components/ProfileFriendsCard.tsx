import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Gamepad2, Search, UserPlus, Users } from "lucide-react";
import { buildProfilePath } from "../../../app/routes/paths";
import type { FriendActivityDto } from "../../../shared/api/types";
import { getAvatarInitials, normalizeText } from "../../../shared/lib/formatters";
import { FriendActions } from "./FriendActions";

export interface ProfileFriendsCardProps {
  friends: FriendActivityDto[];
  hasError?: boolean;
  onToggleFriend: (friendId: string, currentlyFriend: boolean) => Promise<void>;
  onAcceptFriendRequest?: (
    requestId: string,
    targetUsername?: string
  ) => Promise<void>;
  onCancelOrDeclineFriendRequest?: (
    requestId: string,
    targetUsername?: string
  ) => Promise<void>;
}

function FriendRow({
  friend,
  onToggleFriend,
  onAcceptFriendRequest,
  onCancelOrDeclineFriendRequest,
}: {
  friend: FriendActivityDto;
  onToggleFriend: (friendId: string, currentlyFriend: boolean) => Promise<void>;
  onAcceptFriendRequest?: (
    requestId: string,
    targetUsername?: string
  ) => Promise<void>;
  onCancelOrDeclineFriendRequest?: (
    requestId: string,
    targetUsername?: string
  ) => Promise<void>;
}) {
  const status =
    friend.friendshipStatus ?? (friend.isFriend ? "Accepted" : "None");
  const profilePath = buildProfilePath(friend.username);
  const requestId = friend.friendshipId;

  return (
    <article className="flex items-center justify-between gap-3 py-2.5">
      <Link
        to={profilePath}
        className="group flex min-w-0 flex-1 items-center gap-3 focus:outline-none"
      >
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-white/10 bg-[#111827] text-xs font-bold text-[#7DD3FC] transition-colors group-hover:border-[#38BDF8]/50"
        >
          {getAvatarInitials(friend.displayName)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-1.5">
            <p className="max-w-full shrink-0 truncate text-sm font-semibold text-zinc-100 transition-colors group-hover:text-[#38BDF8]">
              {friend.displayName}
            </p>
            <span className="min-w-0 truncate text-[11px] text-zinc-500">
              @{friend.username}
            </span>
          </div>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-zinc-300">
            <Gamepad2 className="h-3 w-3 shrink-0 text-[#38BDF8]" />
            <span className="truncate">{friend.currentGameTitle}</span>
          </p>
        </div>
      </Link>

      <FriendActions
        status={status}
        name={friend.displayName}
        compact
        onAdd={() => onToggleFriend(friend.id, false)}
        onRemove={() => onToggleFriend(friend.id, true)}
        onAccept={
          requestId && onAcceptFriendRequest
            ? () => onAcceptFriendRequest(requestId, friend.username)
            : undefined
        }
        onCancelOrDecline={
          requestId && onCancelOrDeclineFriendRequest
            ? () => onCancelOrDeclineFriendRequest(requestId, friend.username)
            : undefined
        }
      />
    </article>
  );
}

export function ProfileFriendsCard({
  friends,
  hasError = false,
  onToggleFriend,
  onAcceptFriendRequest,
  onCancelOrDeclineFriendRequest,
}: ProfileFriendsCardProps) {
  const [query, setQuery] = useState("");
  const [showDiscover, setShowDiscover] = useState(false);

  const normalizedQuery = normalizeText(query);

  const filteredFriends = useMemo(() => {
    if (!normalizedQuery) return friends;
    return friends.filter(
      (f) =>
        normalizeText(f.displayName).includes(normalizedQuery) ||
        normalizeText(f.username).includes(normalizedQuery) ||
        normalizeText(f.currentGameTitle).includes(normalizedQuery)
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
      <div className="space-y-3">
        <div className="flex items-center gap-2.5 border-b border-[#8B5CF6]/60 pb-2">
          <Users className="h-4 w-4 shrink-0 text-[#38BDF8]" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-semibold text-white">
              Amigos ({totalConnectedCount})
            </h2>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="search"
              aria-label="Filtrar jogadores"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar jogador ou jogo..."
              className="w-full rounded-sm border border-white/[0.08] bg-[#0B0F17] py-1.5 pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
            />
          </div>

          {discoverFriends.length > 0 && !normalizedQuery && (
            <button
              type="button"
              onClick={() => setShowDiscover((prev) => !prev)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-sm border border-white/[0.1] bg-[#0B0F17] px-3 py-1.5 text-[11px] text-zinc-300 transition-colors hover:border-[#38BDF8]/50 hover:text-[#38BDF8]"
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
          {hasError
            ? "Não foi possível carregar seus amigos."
            : normalizedQuery
            ? "Nenhum amigo encontrado para essa busca."
            : "Você ainda não adicionou amigos na comunidade."}
        </p>
      ) : (
        <div className="divide-y divide-slate-800/60">
          {connectedFriends.map((friend) => (
            <FriendRow
              key={friend.id}
              friend={friend}
              onToggleFriend={onToggleFriend}
              onAcceptFriendRequest={onAcceptFriendRequest}
              onCancelOrDeclineFriendRequest={onCancelOrDeclineFriendRequest}
            />
          ))}
        </div>
      )}

      {shouldShowDiscover && discoverFriends.length > 0 && (
        <div className="space-y-2.5 border-t border-white/[0.06] pt-3.5">
          <p className="text-xs text-zinc-400">
            Descobrir na comunidade
          </p>
          <div className="divide-y divide-slate-800/60">
            {discoverFriends.map((friend) => (
              <FriendRow
                key={friend.id}
                friend={friend}
                onToggleFriend={onToggleFriend}
                onAcceptFriendRequest={onAcceptFriendRequest}
                onCancelOrDeclineFriendRequest={onCancelOrDeclineFriendRequest}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
