import { useMemo } from "react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { PlatformIcon } from "../../../shared/ui/PlatformIcon";
import { countCompletedOnPlatform } from "./ProfileFavoritePlatformTag";
import { SectionTitle } from "./SectionTitle";

export interface ProfilePlatformsCardProps {
  favoritePlatform?: string | null;
  ownedPlatforms?: string[] | null;
  shelf: ShelfEntryDto[];
}

export function ProfilePlatformsCard({
  favoritePlatform,
  ownedPlatforms,
  shelf,
}: ProfilePlatformsCardProps) {
  const favorite = favoritePlatform?.trim() || null;

  const platforms = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ name: string; isFavorite: boolean; completedCount: number }> = [];

    const add = (raw: string | null | undefined, isFavorite: boolean) => {
      const name = raw?.trim();
      if (!name) return;
      const key = name.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push({
        name,
        isFavorite,
        completedCount: countCompletedOnPlatform(shelf, name),
      });
    };

    if (favorite) add(favorite, true);
    for (const plat of ownedPlatforms ?? []) {
      add(plat, false);
    }

    return list;
  }, [favorite, ownedPlatforms, shelf]);

  if (platforms.length === 0) return null;

  return (
    <section data-testid="bento-platforms" className="flex flex-col gap-5">
      <SectionTitle titulo="Plataformas" total={platforms.length} />

      <ul className="divide-y divide-white/[0.07]">
        {platforms.map((plat) => (
          <li
            key={plat.name}
            className="flex items-center justify-between gap-3 py-2.5"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <PlatformIcon
                platform={plat.name}
                className={`h-4 w-4 shrink-0 ${
                  plat.isFavorite ? "text-[#7DD3FC]" : "text-slate-400"
                }`}
              />
              <span className="truncate text-sm font-medium text-zinc-100">
                {plat.name}
              </span>
              {plat.isFavorite && (
                <span className="font-hud-mono shrink-0 rounded-sm bg-[#38BDF8]/10 px-1.5 py-0.5 text-[0.625rem] font-semibold text-[#7DD3FC]">
                  Favorita
                </span>
              )}
            </div>

            <span
              className={`font-hud-mono shrink-0 text-xs tabular-nums ${
                plat.completedCount > 0 ? "text-zinc-300" : "text-slate-500"
              }`}
            >
              {plat.completedCount}{" "}
              {plat.completedCount === 1 ? "zerado" : "zerados"}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
