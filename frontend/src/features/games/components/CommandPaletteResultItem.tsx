import { Check } from "lucide-react";
import type { CatalogGameDto } from "../../../shared/api/types";
import {
  abbreviatePlatform,
  formatCampaignHours,
} from "../../../shared/lib/formatters";

function getGameResultMeta(game: CatalogGameDto) {
  const avgTimeLabel =
    formatCampaignHours(game.mainStoryMinutes) ??
    formatCampaignHours(game.explorerMinutes) ??
    formatCampaignHours(game.timeToBeatNormallyMinutes);

  const platforms =
    game.platforms.length > 0 ? game.platforms : game.officialPlatforms;
  const visiblePlatforms = platforms.slice(0, 3);
  const extraPlatforms = Math.max(0, platforms.length - visiblePlatforms.length);

  const combinedTags = Array.from(new Set([...game.genres, ...game.themes]));
  const visibleTags = combinedTags.slice(0, 3);
  const extraTags = Math.max(0, combinedTags.length - visibleTags.length);

  return {
    avgTimeLabel,
    visiblePlatforms,
    extraPlatforms,
    visibleTags,
    extraTags,
  };
}

export interface CommandPaletteResultItemProps {
  game: CatalogGameDto;
  isSelected: boolean;
  isOnShelf: boolean;
  onHover: () => void;
  onSelect: (game: CatalogGameDto) => void;
}

export function CommandPaletteResultItem({
  game,
  isSelected,
  isOnShelf,
  onHover,
  onSelect,
}: CommandPaletteResultItemProps) {
  const {
    avgTimeLabel,
    visiblePlatforms,
    extraPlatforms,
    visibleTags,
    extraTags,
  } = getGameResultMeta(game);

  return (
    <li role="option" aria-selected={isSelected} onMouseEnter={onHover}>
      <button
        type="button"
        onClick={() => onSelect(game)}
        className={`w-full text-left rounded-xl border px-3 py-2.5 transition-colors cursor-pointer ${
          isSelected
            ? "border-[#38BDF8]/40 bg-[#161C2B]"
            : "border-transparent hover:border-white/10 hover:bg-[#161C2B]/65"
        }`}
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          {game.coverUrl ? (
            <img
              src={game.coverUrl}
              alt={game.title}
              className="h-14 w-10 shrink-0 rounded-md border border-white/10 bg-[#0B0F17] object-cover"
            />
          ) : (
            <div className="flex h-14 w-10 shrink-0 items-center justify-center rounded-md border border-white/10 bg-[#161C2B] text-[10px] text-zinc-500">
              Capa
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-semibold text-zinc-100">
                {game.title}
              </p>
              {game.releaseYear > 0 && (
                <span className="font-hud-mono shrink-0 text-[11px] text-zinc-500">
                  {game.releaseYear}
                </span>
              )}
              {isOnShelf && (
                <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-sm border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                  <Check className="h-3 w-3" />
                  <span>Na estante</span>
                </span>
              )}
            </div>

            {(game.developer || avgTimeLabel) && (
              <p className="truncate text-xs text-zinc-300/90">
                {[game.developer, avgTimeLabel ? `Média ${avgTimeLabel}` : null]
                  .filter(Boolean)
                  .join(" • ")}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              {visiblePlatforms.map((plat) => (
                <span
                  key={plat}
                  className="font-hud-mono rounded-md border border-white/10 bg-[#0B0F17] px-1.5 py-0.5 text-[10px] text-zinc-200"
                >
                  {abbreviatePlatform(plat)}
                </span>
              ))}
              {extraPlatforms > 0 && (
                <span className="font-hud-mono rounded-md border border-white/[0.08] bg-[#0B0F17] px-1.5 py-0.5 text-[10px] text-zinc-400">
                  +{extraPlatforms}
                </span>
              )}
              {visibleTags.map((tag) => (
                <span
                  key={tag}
                  className="font-hud-mono rounded-sm border border-[#38BDF8]/25 bg-[#38BDF8]/10 px-1.5 py-0.5 text-[10px] text-[#BAE6FD]"
                >
                  {tag}
                </span>
              ))}
              {extraTags > 0 && (
                <span className="font-hud-mono rounded-md border border-white/[0.08] bg-[#0B0F17] px-1.5 py-0.5 text-[10px] text-zinc-400">
                  +{extraTags}
                </span>
              )}
            </div>
          </div>
        </div>
      </button>
    </li>
  );
}
