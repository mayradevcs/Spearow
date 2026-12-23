import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Check, Gamepad2, Search, UserPlus, Users, X } from "lucide-react";
import { buildProfilePath } from "../../../app/routes/paths";
import type { FriendActivityDto } from "../../../shared/api/types";
import { getAvatarInitials } from "../../../shared/lib/formatters";

export interface ProfileFriendsCardProps {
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

  return (
    <article className="flex items-center justify-between gap-3 border-b border-white/[0.05] py-2.5 last:border-b-0">
      <Link
        to={profilePath}
        className="group flex min-w-0 flex-1 items-center gap-3 focus:outline-none"
      >
        <div
          className="font-hud-mono flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#172033] text-xs font-bold text-[#7DD3FC] transition-colors group-hover:border-[#38BDF8]/50"
        >
          {getAvatarInitials(friend.displayName)}
        </div>
        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5">
            <p className="truncate text-sm font-semibold text-zinc-100 transition-colors group-hover:text-[#38BDF8]">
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
      </Link>

      {status === "IncomingPending" && friend.friendshipId ? (
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              void onAcceptFriendRequest?.(friend.friendshipId!, friend.username)
            }
            className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-[#10B981]/50 bg-[#10B981]/15 px-2 py-1 text-[11px] font-semibold text-[#6EE7B7] hover:bg-[#10B981]/25"
          >
            <Check className="h-3 w-3" />
            <span>Aceitar</span>
          </button>
          <button
            type="button"
            aria-label={`Recusar pedido de ${friend.displayName}`}
            onClick={() =>
              void onCancelOrDeclineFriendRequest?.(
                friend.friendshipId!,
                friend.username
              )
            }
            className="font-hud-mono inline-flex items-center rounded-sm border border-white/[0.1] bg-[#06070A] p-1 text-zinc-400 hover:border-rose-500/45 hover:text-rose-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : status === "OutgoingPending" ? (
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="font-hud-mono rounded-sm border border-white/[0.1] bg-[#0D1017] px-2 py-1 text-[11px] text-zinc-300">
            Pedido enviado
          </span>
          {friend.friendshipId && onCancelOrDeclineFriendRequest && (
            <button
              type="button"
              aria-label={`Cancelar pedido para ${friend.displayName}`}
              onClick={() =>
                void onCancelOrDeclineFriendRequest(
                  friend.friendshipId!,
                  friend.username
                )
              }
              className="font-hud-mono inline-flex items-center rounded-sm border border-white/[0.1] bg-[#06070A] p-1 text-zinc-400 hover:border-rose-500/45 hover:text-rose-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ) : (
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
      )}
    </article>
  );
}

export function ProfileFriendsCard({
  friends,
  onToggleFriend,
  onAcceptFriendRequest,
  onCancelOrDeclineFriendRequest,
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
              onAcceptFriendRequest={onAcceptFriendRequest}
              onCancelOrDeclineFriendRequest={onCancelOrDeclineFriendRequest}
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
