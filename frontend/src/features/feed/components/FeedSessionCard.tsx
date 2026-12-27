import { Link, useInRouterContext } from "react-router";
import { Bookmark, Clock } from "lucide-react";
import { buildProfilePath } from "../../../app/routes/paths";
import type { FeedSessionItemDto } from "../../../shared/api/types";
import {
  formatDurationCompact,
  formatRelativeTimePtBr,
  getAvatarInitials,
} from "../../../shared/lib/formatters";

interface FeedSessionCardProps {
  item: FeedSessionItemDto;
  now?: Date;
}

export function FeedSessionCard({ item, now }: FeedSessionCardProps) {
  const inRouter = useInRouterContext();
  const initials = getAvatarInitials(item.displayName);
  const relativeTime = formatRelativeTimePtBr(item.playedAt, now);
  const actionLabel =
    item.action === "CompletedGame" ? "Zerou" : item.action === "AddedToWantToPlay" ? "Quer jogar" : null;
  const note = item.checkpointNote?.trim();
  const profilePath = buildProfilePath(item.username);

  const playerHeaderContent = (
    <>
      <span
        aria-hidden="true"
        className="h-9 w-9 shrink-0 rounded-lg border border-white/10 bg-[#172033] flex items-center justify-center font-hud-mono text-xs font-bold text-[#7DD3FC] shadow-sm transition-colors group-hover:border-[#38BDF8]/50"
      >
        {initials}
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-zinc-100 transition-colors group-hover:text-[#38BDF8]">
          {item.displayName}
        </p>
        <p className="font-hud-mono truncate text-xs text-zinc-400">
          @{item.username}
        </p>
      </div>
    </>
  );

  return (
    <article className="rounded-xl border border-white/10 bg-[#111622] p-5 transition-colors hover:border-[#38BDF8]/35">
      <header className="flex items-center justify-between gap-3">
        {inRouter ? (
          <Link to={profilePath} className="group flex items-center gap-3 min-w-0">
            {playerHeaderContent}
          </Link>
        ) : (
          <a href={profilePath} className="group flex items-center gap-3 min-w-0">
            {playerHeaderContent}
          </a>
        )}

        <time
          dateTime={item.playedAt}
          className="font-hud-mono shrink-0 text-[0.6875rem] font-medium text-zinc-400"
        >
          {relativeTime}
        </time>
      </header>

      <div className="mt-4 flex items-start gap-4">
        {item.gameCoverUrl ? (
          <img
            src={item.dlcCoverUrl ?? item.gameCoverUrl}
            alt={item.dlcName ?? item.gameTitle}
            loading="lazy"
            className="h-20 w-14 shrink-0 rounded-lg border border-white/10 bg-[#0B0F17] object-cover shadow-md"
          />
        ) : (
          <div aria-hidden="true" className="h-20 w-14 shrink-0 rounded-lg bg-[#161C2B]" />
        )}

        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <h2 className="truncate text-base font-semibold tracking-tight text-zinc-100">
              {item.dlcName ?? item.gameTitle}
            </h2>
            {item.dlcName && <p className="truncate text-xs text-zinc-300">DLC de {item.gameTitle}</p>}
            {item.platform && (
              <p className="font-hud-mono text-[0.6875rem] text-zinc-400">
                {item.platform}
              </p>
            )}
          </div>

          <span className="font-hud-mono inline-flex items-center gap-1.5 rounded-md border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2.5 py-1 text-xs font-semibold tabular-nums text-[#38BDF8]">
            {item.durationMinutes !== null && <Clock className="h-3.5 w-3.5 text-[#38BDF8]" />}
            <span>
              {item.durationMinutes !== null ? formatDurationCompact(item.durationMinutes) : actionLabel}
            </span>
          </span>
        </div>
      </div>

      {note && (
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border-l-2 border-l-[#8B5CF6] bg-[#161C2B] px-3.5 py-2.5">
          <Bookmark className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />
          <p className="text-xs leading-relaxed text-zinc-300">{note}</p>
        </div>
      )}
    </article>
  );
}
