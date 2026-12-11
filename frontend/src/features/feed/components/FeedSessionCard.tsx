import { Bookmark, Clock } from "lucide-react";
import type { AvatarColor, FeedSessionItemDto } from "../../../shared/api/types";
import {
  formatDurationCompact,
  formatRelativeTimePtBr,
  getAvatarInitials,
} from "../../../shared/lib/formatters";

const AVATAR_GRADIENTS: Record<AvatarColor, string> = {
  violet: "from-violet-500 to-purple-700",
  fuchsia: "from-fuchsia-500 to-pink-700",
  indigo: "from-indigo-500 to-blue-700",
  emerald: "from-emerald-500 to-teal-700",
};

interface FeedSessionCardProps {
  item: FeedSessionItemDto;
  now?: Date;
}

export function FeedSessionCard({ item, now }: FeedSessionCardProps) {
  const initials = getAvatarInitials(item.displayName);
  const gradient = AVATAR_GRADIENTS[item.avatarColor ?? "violet"];
  const relativeTime = formatRelativeTimePtBr(item.playedAt, now);
  const formattedDuration = formatDurationCompact(item.durationMinutes);
  const note = item.checkpointNote?.trim();

  return (
    <article className="rounded-2xl border border-white/[0.07] bg-[#13161D] p-5 transition-colors hover:border-white/[0.12]">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span
            aria-hidden="true"
            className={`h-9 w-9 shrink-0 rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center text-xs font-bold text-white shadow-sm`}
          >
            {initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-zinc-100">
              {item.displayName}
            </p>
            <p className="truncate text-xs text-zinc-400">@{item.username}</p>
          </div>
        </div>

        <time
          dateTime={item.playedAt}
          className="shrink-0 text-xs font-medium text-zinc-400"
        >
          {relativeTime}
        </time>
      </header>

      <div className="mt-4 flex items-start gap-4">
        <img
          src={item.gameCoverUrl}
          alt={item.gameTitle}
          className="h-20 w-14 shrink-0 rounded-lg border border-white/10 bg-[#0B0D11] object-cover shadow-md"
        />

        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <h2 className="truncate text-base font-semibold tracking-tight text-zinc-100">
              {item.gameTitle}
            </h2>
            <p className="text-xs text-zinc-400">{item.platform}</p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/15 px-2.5 py-1 text-xs font-semibold tabular-nums text-violet-200">
            <Clock className="h-3.5 w-3.5 text-violet-300" />
            <span>{formattedDuration}</span>
          </span>
        </div>
      </div>

      {note && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-[#0B0D11] px-3.5 py-2.5">
          <Bookmark className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
          <p className="text-xs leading-relaxed text-zinc-300">{note}</p>
        </div>
      )}
    </article>
  );
}
