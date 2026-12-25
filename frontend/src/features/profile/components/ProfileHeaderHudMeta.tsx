import { Gamepad2 } from "lucide-react";
import type {
  AnalyticsDto,
  PlayerProgressionSummary,
  PublicPlayingNowDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { resolveRankCatalogItem, RANK_CATALOG } from "../../../shared/constants/ranks";
import { diffDaysFromReference } from "../../../shared/lib/activityStats";

export function ProfileHeaderRankPanel({
  progression,
  onOpenRankModal,
}: {
  progression?: PlayerProgressionSummary | null;
  onOpenRankModal?: () => void;
}) {
  if (!progression) {
    const totalSegments = RANK_CATALOG.length;
    return (
      <div
        data-testid="profile-level-skeleton"
        aria-hidden="true"
        className="flex w-full items-center gap-3.5 animate-pulse"
      >
        <div className="h-16 w-16 shrink-0 rounded-sm bg-white/[0.06]" />
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
          <div className="flex items-center gap-2.5">
            <div className="h-3.5 w-24 rounded bg-white/[0.08]" />
            <div className="h-3.5 w-16 rounded bg-white/[0.06]" />
          </div>
          <div className="flex gap-1.5">
            {Array.from({ length: totalSegments }, (_, index) => (
              <span
                key={index}
                className="h-2 flex-1 rounded-[2px] bg-[#1E2536]"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const currentRank = resolveRankCatalogItem(progression.rankTier);
  const totalSegments = Math.max(1, progression.maxRankTier || RANK_CATALOG.length);
  const filledSegments = Math.min(totalSegments, Math.max(0, currentRank.tier));

  const content = (
    <>
      <img
        src={currentRank.badgeSrc}
        alt={`Badge nível ${currentRank.title}`}
        data-testid="profile-level-badge"
        className="h-16 w-16 shrink-0 object-contain"
      />

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 text-left">
        <div className="flex items-center gap-2.5 text-[13px] leading-none">
          <span className="truncate text-sm font-semibold text-white">
            {currentRank.title}
          </span>
          <span className="text-slate-500" aria-hidden="true">
            ·
          </span>
          <span className="shrink-0 font-medium tabular-nums text-[#7DD3FC]">
            Nível {currentRank.tier}/{totalSegments}
          </span>
        </div>

        <div
          data-testid="profile-xp-bar"
          className="flex gap-1"
          aria-label={`Progresso de patente: nível ${currentRank.tier} de ${totalSegments}`}
        >
          {Array.from({ length: totalSegments }, (_, index) => (
            <span
              key={index}
              data-testid={index === 0 ? "profile-xp-bar-fill" : undefined}
              className={`h-2 flex-1 rounded-[2px] ${
                index < filledSegments ? "bg-[#8B5CF6]" : "bg-[#1E2536]"
              }`}
            />
          ))}
        </div>
      </div>
    </>
  );

  return (
    <div data-testid="profile-level-card">
      {onOpenRankModal ? (
        <button
          type="button"
          onClick={onOpenRankModal}
          aria-label="Ver todos os níveis de patente"
          className="flex w-full items-center gap-3.5 transition-opacity hover:opacity-85"
        >
          {content}
        </button>
      ) : (
        <div className="flex w-full items-center gap-3.5">{content}</div>
      )}
    </div>
  );
}

const MONTHS_PT_ABBR = [
  "jan", "fev", "mar", "abr", "mai", "jun",
  "jul", "ago", "set", "out", "nov", "dez",
] as const;

function resolveTodayIso(todayDate?: string | null): string {
  return todayDate && /^\d{4}-\d{2}-\d{2}$/.test(todayDate)
    ? todayDate
    : new Date().toISOString().slice(0, 10);
}

function parseTimestampMs(iso?: string | null): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  if (!Number.isNaN(parsed)) return parsed;
  const day = iso.slice(0, 10);
  const parts = day.split("-").map(Number);
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    return Date.UTC(parts[0]!, parts[1]! - 1, parts[2]!);
  }
  return 0;
}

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
          <span className="text-[11px] font-semibold text-[#6EE7B7]">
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

function formatMemberSinceLabel(createdAtUtc?: string | null): string | null {
  if (!createdAtUtc) return null;
  const date = new Date(createdAtUtc);
  if (Number.isNaN(date.getTime())) return null;
  const month = MONTHS_PT_ABBR[date.getUTCMonth()];
  const year = date.getUTCFullYear();
  if (!month || !year) return null;
  return `${month} ${year}`;
}

function formatLastSessionRelative(
  isoDate: string,
  todayIso: string
): string {
  const diff = diffDaysFromReference(isoDate, todayIso);
  if (diff <= 0) return "hoje";
  if (diff === 1) return "ontem";
  if (diff < 7) return `há ${diff} dias`;
  if (diff < 30) {
    const weeks = Math.floor(diff / 7);
    return weeks === 1 ? "há 1 semana" : `há ${weeks} semanas`;
  }
  if (diff < 365) {
    const months = Math.floor(diff / 30);
    return months === 1 ? "há 1 mês" : `há ${months} meses`;
  }
  const years = Math.floor(diff / 365);
  return years === 1 ? "há 1 ano" : `há ${years} anos`;
}

function resolveLastSessionDate(
  shelf: ShelfEntryDto[],
  analytics?: AnalyticsDto | null
): string | null {
  let latestIso: string | null = null;
  let latestMs = 0;

  for (const session of analytics?.recentSessions ?? []) {
    const ms = parseTimestampMs(session.sessionDate);
    if (ms > latestMs) {
      latestMs = ms;
      latestIso = session.sessionDate;
    }
  }

  for (const entry of shelf) {
    if (!entry.lastSessionDate) continue;
    const ms = parseTimestampMs(entry.lastSessionDate);
    if (ms > latestMs) {
      latestMs = ms;
      latestIso = entry.lastSessionDate;
    }
  }

  return latestIso;
}

export function ProfileHeaderFooterMeta({
  createdAtUtc,
  totalGamesCount,
  friendsCount,
  lastSessionAtUtc,
  shelf,
  analytics,
  isShelfLoading = false,
}: {
  createdAtUtc?: string | null;
  totalGamesCount?: number;
  friendsCount?: number;
  lastSessionAtUtc?: string | null;
  shelf: ShelfEntryDto[];
  analytics?: AnalyticsDto | null;
  isShelfLoading?: boolean;
}) {
  // labelFirst: o texto se lê "rótulo valor" em vez de "valor rótulo".
  const parts: { label: string; value: string; labelFirst?: boolean }[] = [];

  const registeredCount =
    totalGamesCount ?? (isShelfLoading ? undefined : shelf.length);
  if (registeredCount !== undefined) {
    parts.push({
      label: registeredCount === 1 ? "jogo cadastrado" : "jogos cadastrados",
      value: `${registeredCount}`,
    });
  }

  if (typeof friendsCount === "number") {
    parts.push({
      label: friendsCount === 1 ? "amigo" : "amigos",
      value: `${friendsCount}`,
    });
  }

  const lastSessionDate =
    lastSessionAtUtc ?? resolveLastSessionDate(shelf, analytics);
  if (lastSessionDate) {
    const todayIso = resolveTodayIso(analytics?.todayDate);
    parts.push({
      label: "Última sessão",
      value: formatLastSessionRelative(lastSessionDate, todayIso),
      labelFirst: true,
    });
  }

  const memberSince = formatMemberSinceLabel(createdAtUtc);
  if (memberSince) {
    parts.push({ label: "Membro desde", value: memberSince, labelFirst: true });
  }

  if (parts.length === 0) return null;

  return (
    <dl
      data-testid="profile-footer-meta"
      className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-slate-400"
    >
      {parts.map(({ label, value, labelFirst }) => {
        const labelNode = (
          <dt>{label}</dt>
        );
        const valueNode = (
          <dd className="font-semibold tabular-nums text-slate-100">
            {value}
          </dd>
        );
        return (
          <div
            key={label}
            className="flex items-baseline gap-1"
          >
            {labelFirst ? labelNode : valueNode}{" "}
            {labelFirst ? valueNode : labelNode}
          </div>
        );
      })}
    </dl>
  );
}
