import { Compass, Gamepad2 } from "lucide-react";
import type {
  AnalyticsDto,
  PlayerArchetypeSummary,
  PlayerProgressionSummary,
  PublicPlayingNowDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { resolveRankCatalogItem } from "../../../shared/constants/ranks";
import { diffDaysFromReference } from "../../../shared/lib/activityStats";

export function ProfileHeaderRankPanel({
  progression,
}: {
  progression?: PlayerProgressionSummary | null;
}) {
  if (!progression) {
    const totalSegments = 11;
    return (
      <div
        data-testid="profile-level-skeleton"
        aria-hidden="true"
        className="flex min-w-[250px] items-center gap-3.5 animate-pulse"
      >
        <div className="h-11 w-11 shrink-0 rounded-md bg-white/[0.06]" />
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
          <div className="flex items-center gap-2.5">
            <div className="h-3.5 w-24 rounded bg-white/[0.08]" />
            <div className="h-3.5 w-16 rounded bg-white/[0.06]" />
          </div>
          <div className="flex gap-1.5">
            {Array.from({ length: totalSegments }, (_, index) => (
              <span
                key={index}
                className="h-2 flex-1 rounded-[3px] bg-[#1E2536]"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const currentRank = resolveRankCatalogItem(progression.rankTier);
  const totalSegments = Math.max(1, progression.maxRankTier || 11);
  const filledSegments = Math.min(totalSegments, Math.max(0, currentRank.tier));

  return (
    <div
      data-testid="profile-level-card"
      className="flex min-w-[250px] items-center gap-3.5"
    >
      <img
        src={currentRank.badgeSrc}
        alt={`Badge nível ${currentRank.title}`}
        data-testid="profile-level-badge"
        className="h-11 w-11 shrink-0 object-contain"
      />

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
        <div className="font-hud-mono flex items-center gap-2.5 text-[13px] leading-none">
          <span className="font-pixel truncate text-sm font-bold uppercase tracking-wider text-white">
            {currentRank.title}
          </span>
          <span className="text-slate-500" aria-hidden="true">
            ·
          </span>
          <span className="shrink-0 tabular-nums font-semibold text-[#38BDF8]">
            NÍVEL {currentRank.tier}
          </span>
        </div>

        <div
          data-testid="profile-xp-bar"
          className="flex gap-1.5"
          aria-label={`Progresso de patente: nível ${currentRank.tier} de ${totalSegments}`}
        >
          {Array.from({ length: totalSegments }, (_, index) => {
            const isFilled = index < filledSegments;
            return (
              <span
                key={index}
                data-testid={index === 0 ? "profile-xp-bar-fill" : undefined}
                className={`h-2 flex-1 rounded-[3px] ${
                  isFilled ? "bg-[#8B5CF6]" : "bg-[#1E2536]"
                }`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ProfileHeaderPrimaryArchetype({
  archetypes,
}: {
  archetypes?: PlayerArchetypeSummary | null;
}) {
  if (!archetypes) {
    return null;
  }

  if (archetypes.primary) {
    return (
      <span
        data-testid="profile-archetype-primary"
        title={archetypes.primary.reason}
        className="inline-flex items-center gap-1.5 text-xs font-medium"
      >
        <Compass className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        <span className="font-hud-mono text-[11px] uppercase tracking-wider text-slate-400">
          ARQUÉTIPO:
        </span>
        <span className="text-[#38BDF8]">{archetypes.primary.label}</span>
      </span>
    );
  }

  if (archetypes.isCalibrating) {
    const calibratingReason = `Complete pelo menos ${archetypes.minimumCompletedRunsRequired} campanhas para calibrar seus arquétipos (${archetypes.completedRunsCount}/${archetypes.minimumCompletedRunsRequired}).`;

    return (
      <span
        data-testid="profile-archetype-calibrating"
        title={calibratingReason}
        className="font-hud-mono inline-flex items-center text-[11px] font-medium text-slate-400"
      >
        Em Calibração ({archetypes.completedRunsCount}/
        {archetypes.minimumCompletedRunsRequired})
      </span>
    );
  }

  return null;
}

const MONTHS_PT_ABBR = [
  "JAN",
  "FEV",
  "MAR",
  "ABR",
  "MAI",
  "JUN",
  "JUL",
  "AGO",
  "SET",
  "OUT",
  "NOV",
  "DEZ",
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
          className="h-14 w-10 shrink-0 rounded-md border border-white/10 bg-[#172033] object-cover"
        />
      ) : (
        <div className="flex h-14 w-10 shrink-0 items-center justify-center rounded-md border border-white/10 bg-[#172033] text-slate-400">
          <Gamepad2 className="h-4 w-4" />
        </div>
      )}

      <div className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full bg-[#38BDF8] shadow-[0_0_8px_rgba(56,189,248,0.85)]"
          />
          <span className="font-hud-mono text-[10px] font-semibold uppercase tracking-wider text-[#38BDF8]">
            Jogando Agora
          </span>
        </div>
        <p className="mt-0.5 truncate text-sm font-semibold text-white">
          {title}
        </p>
        <p className="font-hud-mono truncate text-[11px] text-slate-400">
          {subtitle}
        </p>
      </div>
    </>
  );

  const cardClass =
    "flex w-full max-w-[300px] items-center gap-3 rounded-xl border border-white/10 bg-[#0B0F17]/80 p-2.5 pr-4 backdrop-blur-sm transition-colors";

  if (entry && onOpenCampaignDrawer) {
    return (
      <button
        type="button"
        data-testid="profile-playing-now-card"
        onClick={() => onOpenCampaignDrawer(entry)}
        className={`${cardClass} hover:border-[#38BDF8]/40 hover:bg-[#0B0F17]/95`}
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
  return `MEMBRO DESDE ${month} ${year}`;
}

function formatLastSessionRelativeUpper(
  isoDate: string,
  todayIso: string
): string {
  const diff = diffDaysFromReference(isoDate, todayIso);
  if (diff <= 0) return "HOJE";
  if (diff === 1) return "ONTEM";
  if (diff < 7) return `HÁ ${diff} DIAS`;
  if (diff < 30) {
    const weeks = Math.floor(diff / 7);
    return weeks === 1 ? "HÁ 1 SEMANA" : `HÁ ${weeks} SEMANAS`;
  }
  if (diff < 365) {
    const months = Math.floor(diff / 30);
    return months === 1 ? "HÁ 1 MÊS" : `HÁ ${months} MESES`;
  }
  const years = Math.floor(diff / 365);
  return years === 1 ? "HÁ 1 ANO" : `HÁ ${years} ANOS`;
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
  const parts: string[] = [];

  const memberSince = formatMemberSinceLabel(createdAtUtc);
  if (memberSince) {
    parts.push(memberSince);
  }

  if (typeof totalGamesCount === "number") {
    parts.push(
      `${totalGamesCount} ${totalGamesCount === 1 ? "JOGO CADASTRADO" : "JOGOS CADASTRADOS"}`
    );
  } else if (!isShelfLoading) {
    const registeredCount = shelf.length;
    parts.push(
      `${registeredCount} ${registeredCount === 1 ? "JOGO CADASTRADO" : "JOGOS CADASTRADOS"}`
    );
  }

  if (typeof friendsCount === "number") {
    parts.push(
      `${friendsCount} ${friendsCount === 1 ? "AMIGO" : "AMIGOS"}`
    );
  }

  const lastSessionDate =
    lastSessionAtUtc ?? resolveLastSessionDate(shelf, analytics);
  if (lastSessionDate) {
    const todayIso = resolveTodayIso(analytics?.todayDate);
    parts.push(
      `ÚLTIMA SESSÃO: ${formatLastSessionRelativeUpper(lastSessionDate, todayIso)}`
    );
  }

  if (parts.length === 0) return null;

  return (
    <p
      data-testid="profile-footer-meta"
      className="font-hud-mono flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] uppercase tracking-wider text-slate-400"
    >
      {parts.map((part, index) => (
        <span key={part} className="inline-flex items-center gap-2">
          {index > 0 && (
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
          )}
          <span>{part}</span>
        </span>
      ))}
    </p>
  );
}
