import { Bookmark, Gamepad2 } from "lucide-react";
import type { AvatarColor, FriendActivityDto } from "../../../shared/api/types";
import { getAvatarInitials } from "../../../shared/lib/formatters";

const AVATAR_GRADIENTS: Record<AvatarColor, string> = {
  violet: "from-[#8B5CF6] to-purple-700 border-[#8B5CF6]/55",
  fuchsia: "from-fuchsia-500 to-pink-700 border-fuchsia-400/55",
  indigo: "from-[#38BDF8] to-indigo-700 border-[#38BDF8]/55",
  emerald: "from-[#10B981] to-teal-700 border-[#10B981]/55",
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
    <article className="hud-panel rounded-xl p-4 space-y-3 transition-colors hover:border-[#38BDF8]/35">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`font-pixel h-11 w-11 shrink-0 rounded-lg border-2 bg-gradient-to-br ${frameClass} flex items-center justify-center text-sm font-bold text-white shadow-sm`}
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
          className={`font-hud-mono shrink-0 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
            friend.isFriend
              ? "border-white/[0.1] bg-[#06070A] text-zinc-200 hover:border-rose-500/40 hover:text-rose-200"
              : "border-[#38BDF8]/50 bg-[#38BDF8]/20 text-white hover:bg-[#38BDF8]/30"
          }`}
        >
          {friend.isFriend ? "Amigo" : "Adicionar"}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="font-hud-mono inline-flex items-center gap-1.5 rounded-md border border-[#10B981]/35 bg-[#10B981]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#10B981]">
          <Gamepad2 className="h-3 w-3" />
          {friend.currentGameTitle}
        </span>
        {friend.currentGameGenre && (
          <span className="font-hud-mono rounded-md border border-white/[0.08] bg-[#06070A] px-2 py-0.5 text-[10px] text-zinc-400">
            {friend.currentGameGenre}
          </span>
        )}
      </div>

      {friend.lastActivityText && (
        <div className="flex items-start gap-2 rounded-lg border border-white/[0.08] bg-[#06070A]/80 px-3 py-2">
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
  const connectedFriends = friends.filter((f) => f.isFriend);
  const discoverFriends = friends.filter((f) => !f.isFriend);

  return (
    <section className="space-y-6">
      <div className="space-y-3">
        <h2 className="font-pixel text-lg font-bold text-zinc-100">Amigos</h2>
        {connectedFriends.length === 0 ? (
          <p className="text-xs text-zinc-400">
            Você ainda não adicionou amigos na comunidade.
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {discoverFriends.map((f) => (
            <FriendCard
              key={f.id}
              friend={f}
              onToggleFriend={onToggleFriend}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
