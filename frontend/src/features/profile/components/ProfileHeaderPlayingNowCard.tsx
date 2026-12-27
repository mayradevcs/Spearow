import { Gamepad2 } from "lucide-react";
import type {
  AnalyticsDto,
  PublicPlayingNowDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { diffDaysFromReference } from "../../../shared/lib/activityStats";
import { parseTimestampMs, resolveTodayIso } from "../lib/sessionDates";

export function resolveRecentPlayingNow(
  shelf: ShelfEntryDto[],
  analytics?: AnalyticsDto | null
): ShelfEntryDto | null {
  const todayIso = resolveTodayIso(analytics?.todayDate);
  const recentSessions = analytics?.recentSessions ?? [];

  let bestEntry: ShelfEntryDto | null = null;
  let bestMs = 0;

  for (const entry of shelf) {
    if (entry.status !== "jogando-agora") continue;

    const candidateDates: string[] = [];
    if (entry.lastSessionDate) candidateDates.push(entry.lastSessionDate);
    if (entry.updatedAt) candidateDates.push(entry.updatedAt);
    for (const run of entry.runs ?? []) {
      if (run.createdAtUtc) candidateDates.push(run.createdAtUtc);
    }
    for (const session of recentSessions) {
      if (
        session.shelfEntryId === entry.id ||
        session.gameTitle === entry.title
      ) {
        candidateDates.push(session.sessionDate);
      }
    }

    let entryLatestIso: string | null = null;
    let entryLatestMs = 0;
    for (const dateStr of candidateDates) {
      const ms = parseTimestampMs(dateStr);
      if (ms > entryLatestMs) {
        entryLatestMs = ms;
        entryLatestIso = dateStr;
      }
    }

    if (!entryLatestIso) continue;
    const diffDays = diffDaysFromReference(entryLatestIso, todayIso);
    if (diffDays < -1 || diffDays > 14) continue;

    if (entryLatestMs > bestMs) {
      bestMs = entryLatestMs;
      bestEntry = entry;
    }
  }

  return bestEntry;
}

export function ProfileHeaderPlayingNowCard({
  entry,
  publicPlayingNow,
  onOpenCampaignDrawer,
}: {
  entry?: ShelfEntryDto | null;
  publicPlayingNow?: PublicPlayingNowDto | null;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
}) {
  const title = entry?.title ?? publicPlayingNow?.title ?? "";
  const coverUrl = entry?.coverUrl ?? publicPlayingNow?.coverUrl ?? null;
  const subtitle = entry
    ? entry.sessionCount > 0
      ? `Sessão #${entry.sessionCount}`
      : entry.playedPlatform ?? entry.platform
    : publicPlayingNow
      ? publicPlayingNow.sessionCount > 0
        ? `Sessão #${publicPlayingNow.sessionCount}`
        : publicPlayingNow.platform
      : "";

  const content = (
    <>
      {coverUrl ? (
        <img
          src={coverUrl}
          alt={title}
          className="aspect-[3/4] w-16 shrink-0 rounded-sm border border-white/10 bg-[#111827] object-cover"
        />
      ) : (
        <div className="flex aspect-[3/4] w-16 shrink-0 items-center justify-center rounded-sm bg-[#111827] text-slate-400">
          <Gamepad2 className="h-6 w-6" />
        </div>
      )}

      <div className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-[2px] bg-[#10B981]"
          />
          <span className="text-[0.6875rem] font-semibold text-[#6EE7B7]">
            Jogando Agora
          </span>
        </div>
        <p
          title={title}
          className="mt-1 line-clamp-2 text-balance text-sm font-semibold leading-snug text-white"
        >
          {title}
        </p>
        <p className="mt-1 truncate text-xs text-slate-400">
          {subtitle}
        </p>
      </div>
    </>
  );

  const cardClass = "flex w-full items-center gap-3.5";

  if (entry && onOpenCampaignDrawer) {
    return (
      <button
        type="button"
        data-testid="profile-playing-now-card"
        onClick={() => onOpenCampaignDrawer(entry)}
        className={`${cardClass} transition-opacity hover:opacity-85`}
      >
        {content}
      </button>
    );
  }

  return (
    <div data-testid="profile-playing-now-card" className={cardClass}>
      {content}
    </div>
  );
}
