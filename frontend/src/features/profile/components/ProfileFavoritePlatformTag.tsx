import { useMemo } from "react";
import { Gamepad2 } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { normalizeRunPlatform } from "../../../shared/constants/platforms";
import { resolveCompletedRuns } from "../../../shared/lib/campaignRuns";

export interface ProfileFavoritePlatformTagProps {
  favoritePlatform?: string | null;
  shelf: ShelfEntryDto[];
  isOwner?: boolean;
  serverCompletedCount?: number;
}

function countCompletedOnPlatform(shelf: ShelfEntryDto[], platform: string): number {
  const key = (value: string) =>
    (normalizeRunPlatform(value) ?? value).trim().toLowerCase();
  const target = key(platform);

  return shelf
    .flatMap(resolveCompletedRuns)
    .filter((run) => key(run.platform) === target).length;
}

export function ProfileFavoritePlatformTag({
  favoritePlatform,
  shelf,
  isOwner = true,
  serverCompletedCount,
}: ProfileFavoritePlatformTagProps) {
  const platform = favoritePlatform?.trim() || null;
  const shelfCompletedCount = useMemo(
    () => (platform ? countCompletedOnPlatform(shelf, platform) : 0),
    [shelf, platform]
  );

  if (!platform) return null;

  // Visitante não recebe a estante inteira: a contagem vem pronta do servidor.
  const completedCount = serverCompletedCount ?? shelfCompletedCount;

  return (
    <div
      data-testid="favorite-platform-card"
      className="inline-flex flex-wrap items-center gap-x-1.5 rounded-sm bg-[#38BDF8]/10 px-2.5 py-1 text-xs text-slate-300"
    >
      <Gamepad2 className="h-3 w-3 shrink-0 text-[#7DD3FC]" />
      <span>Plataforma favorita:</span>
      <span data-testid="profile-primary-platform-badge" className="font-semibold text-[#7DD3FC]">
        {platform}
      </span>
      {(isOwner || serverCompletedCount !== undefined) && (
        <span className="tabular-nums">
          · {completedCount} {completedCount === 1 ? "jogo zerado" : "jogos zerados"}
        </span>
      )}
    </div>
  );
}
