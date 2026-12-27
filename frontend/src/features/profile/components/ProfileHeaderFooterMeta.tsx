import type { AnalyticsDto, ShelfEntryDto } from "../../../shared/api/types";
import { diffDaysFromReference } from "../../../shared/lib/activityStats";
import { parseTimestampMs, resolveTodayIso } from "../lib/sessionDates";

const MONTHS_PT_ABBR = [
  "jan", "fev", "mar", "abr", "mai", "jun",
  "jul", "ago", "set", "out", "nov", "dez",
] as const;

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
      className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem] text-slate-400"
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
