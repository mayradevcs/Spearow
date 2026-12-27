import { SectionTitle } from "./SectionTitle";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Gamepad2, Search } from "lucide-react";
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
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-[#1a2030] text-xs font-bold text-[#7DD3FC] transition-[filter] group-hover:brightness-125"
        >
          {getAvatarInitials(friend.displayName)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-1.5">
            <p className="max-w-full shrink-0 truncate text-sm font-semibold text-[#F8FAFC] transition-colors group-hover:text-[#D8B4FE]">
              {friend.displayName}
            </p>
            <span className="min-w-0 truncate text-[0.6875rem] text-slate-400">
              @{friend.username}
            </span>
          </div>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-400">
            <Gamepad2 className="h-3 w-3 shrink-0 text-[#38BDF8]" />
            <span className="truncate">{friend.currentGameTitle}</span>
          </p>
        </div>
      </Link>

      {status !== "Accepted" && (
      <FriendActions
        status={status}
        name={friend.displayName}
        compact
        onAdd={() => onToggleFriend(friend.id, false)}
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
      )}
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
  const [discoverLimit, setDiscoverLimit] = useState(12);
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
  const incomingRequests = filteredFriends.filter(
    (f) => f.friendshipStatus === "IncomingPending"
  );
  const discoverFriends = filteredFriends.filter(
    (f) => !f.isFriend && f.friendshipStatus !== "IncomingPending"
  );

  const lista = (itens: FriendActivityDto[]) => (
    <div className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
      {itens.map((friend) => (
        <FriendRow
          key={friend.id}
          friend={friend}
          onToggleFriend={onToggleFriend}
          onAcceptFriendRequest={onAcceptFriendRequest}
          onCancelOrDeclineFriendRequest={onCancelOrDeclineFriendRequest}
        />
      ))}
    </div>
  );

  const vazio = (
    <p className="text-xs text-slate-400">
      {hasError
        ? "Não foi possível carregar seus amigos."
        : normalizedQuery
        ? "Nenhum amigo encontrado para essa busca."
        : "Você ainda não adicionou amigos na comunidade."}
    </p>
  );

  return (
    <section id="amigos" className="space-y-8">
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          aria-label="Filtrar jogadores"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar jogador ou jogo..."
          className="w-full rounded-sm bg-[#1a2030] py-2 pl-8 pr-3 text-xs text-[#F8FAFC] placeholder:text-slate-400 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#A78BFA]/60"
        />
      </div>

      {incomingRequests.length > 0 && (
        <div className="space-y-3">
          <SectionTitle titulo="Pedidos" total={incomingRequests.length} />
          {lista(incomingRequests)}
        </div>
      )}

      <div className="space-y-3">
        <SectionTitle titulo="Amigos" total={totalConnectedCount} />
        {connectedFriends.length === 0 ? vazio : lista(connectedFriends)}
      </div>

      {discoverFriends.length > 0 && (
        <div className="space-y-3">
          <SectionTitle titulo="Descobrir na comunidade" total={discoverFriends.length} />
          {lista(discoverFriends.slice(0, discoverLimit))}
          {discoverFriends.length > discoverLimit && (
            <button
              type="button"
              onClick={() => setDiscoverLimit((n) => n + 24)}
              className="font-hud-mono text-xs text-[#C4B5FD] transition-colors hover:text-[#D8B4FE]"
            >
              Ver mais ({discoverFriends.length - discoverLimit}) →
            </button>
          )}
        </div>
      )}
    </section>
  );
}
