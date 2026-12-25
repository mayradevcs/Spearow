import { useMemo } from "react";
import { Gamepad2 } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { normalizeRunPlatform } from "../../../shared/constants/platforms";

export interface ProfileFavoritePlatformTagProps {
  favoritePlatform?: string | null;
  shelf: ShelfEntryDto[];
  isOwner?: boolean;
}

function countCompletedOnPlatform(shelf: ShelfEntryDto[], platform: string): number {
  const key = (value: string) =>
    (normalizeRunPlatform(value) ?? value).trim().toLowerCase();
  const target = key(platform);

  let count = 0;
  for (const entry of shelf) {
    if (entry.runs && entry.runs.length > 0) {
      count += entry.runs.filter(
        (run) => run.status === "finalizados" && key(run.platform) === target
      ).length;
    } else if (entry.status === "finalizados") {
      if (key(entry.playedPlatform ?? entry.platform) === target) count += 1;
    }
  }
  return count;
}

export function ProfileFavoritePlatformTag({
  favoritePlatform,
  shelf,
  isOwner = true,
}: ProfileFavoritePlatformTagProps) {
  const platform = favoritePlatform?.trim() || null;
  const completedCount = useMemo(
    () => (platform ? countCompletedOnPlatform(shelf, platform) : 0),
    [shelf, platform]
  );

  if (!platform) return null;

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
      {(isOwner || shelf.length > 0) && (
        <span className="tabular-nums">
          · {completedCount} {completedCount === 1 ? "jogo zerado" : "jogos zerados"}
        </span>
      )}
    </div>
  );
}
