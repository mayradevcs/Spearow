import { Link } from "react-router";
import { Clock, Gamepad2, Info, Plus } from "lucide-react";
import type {
  CatalogGameDto,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import {
  abbreviatePlatform,
  formatCampaignHours,
} from "../../../shared/lib/formatters";

export const SHELF_STATUS_LABELS: Record<ShelfStatusSlug, string> = {
  "jogando-agora": "Jogando Agora",
  pausados: "Pausado",
  "quero-jogar": "Quero Jogar",
  finalizados: "Finalizado",
  abandonados: "Abandonado",
};

export interface CatalogGameCardProps {
  game: CatalogGameDto;
  shelfEntry?: ShelfEntryDto;
  onInspect: (game: CatalogGameDto) => void;
  className?: string;
}

export function CatalogGameCard({
  game,
  shelfEntry,
  onInspect,
  className = "",
}: CatalogGameCardProps) {
  const shelfTarget =
    shelfEntry?.status === "finalizados" ? "zerados" : shelfEntry?.status;

  const avgTimeLabel =
    formatCampaignHours(game.mainStoryMinutes) ??
    formatCampaignHours(game.explorerMinutes) ??
    formatCampaignHours(game.timeToBeatNormallyMinutes);

  const combinedTags = Array.from(
    new Set([...game.genres, ...(game.themes ?? [])])
  );
  const visibleGenres = combinedTags.slice(0, 2);
  const extraGenresCount = Math.max(0, combinedTags.length - visibleGenres.length);

  const sourcePlatforms =
    game.platforms?.length > 0 ? game.platforms : game.officialPlatforms;
  const visiblePlatforms = sourcePlatforms.slice(0, 3);
  const extraPlatformsCount = Math.max(
    0,
    sourcePlatforms.length - visiblePlatforms.length
  );

  return (
    <article
      className={`group hud-panel rounded-sm overflow-hidden flex flex-col transition-all duration-200 hover:border-[#38BDF8]/55 hover:-translate-y-0.5 ${className}`}
    >
      {/* Poster-first: capa domina >= 65% da área visual do card */}
      <button
        type="button"
        onClick={() => onInspect(game)}
        aria-label={`Ver detalhes de ${game.title}`}
        className="relative aspect-[3/4] w-full overflow-hidden bg-[#06070A] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
      >
        {game.coverUrl ? (
          <img
            src={game.coverUrl}
            alt={game.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="font-pixel flex h-full w-full items-center justify-center bg-[#0D1017] text-sm text-zinc-500">
            SEM CAPA
          </div>
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#06070A] via-[#06070A]/70 to-transparent"
        />

        {/* Ano no canto superior esquerdo */}
        {game.releaseYear > 0 && (
          <span className="font-hud-mono absolute top-2 left-2 rounded-sm border border-white/15 bg-[#06070A]/90 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-200 backdrop-blur-sm">
            {game.releaseYear}
          </span>
        )}

        {/* Status na estante ou Tempo Médio de conclusão no canto superior direito */}
        {shelfEntry ? (
          <span className="font-hud-mono absolute top-2 right-2 rounded-sm border border-[#8B5CF6]/60 bg-[#06070A]/90 px-2 py-0.5 text-[10px] font-semibold text-[#C084FC] backdrop-blur-sm">
            {SHELF_STATUS_LABELS[shelfEntry.status]}
          </span>
        ) : avgTimeLabel ? (
          <span
            title="Tempo médio estimado para zerar"
            className="font-hud-mono absolute top-2 right-2 inline-flex items-center gap-1 rounded-sm border border-[#10B981]/45 bg-[#06070A]/90 px-1.5 py-0.5 text-[10px] font-semibold text-[#10B981] backdrop-blur-sm"
          >
            <Clock className="h-2.5 w-2.5" />
            <span>{avgTimeLabel}</span>
          </span>
        ) : null}

        {/* Barra inferior sobre o gradiente da capa: gênero principal + duração se já estiver na estante */}
        <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between gap-2">
          {visibleGenres.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1 min-w-0">
              {visibleGenres.map((genre) => (
                <span
                  key={genre}
                  className="font-hud-mono truncate rounded-sm border-l-2 border-[#38BDF8] bg-[#06070A]/85 px-1.5 py-0.5 text-[10px] font-medium text-zinc-200 backdrop-blur-sm"
                >
                  {genre}
                </span>
              ))}
              {extraGenresCount > 0 && (
                <span className="font-hud-mono rounded-sm bg-[#06070A]/85 px-1 py-0.5 text-[10px] text-zinc-400">
                  +{extraGenresCount}
                </span>
              )}
            </div>
          ) : (
            <span className="font-hud-mono rounded-sm border-l-2 border-zinc-600 bg-[#06070A]/85 px-1.5 py-0.5 text-[10px] text-zinc-400">
              Campanha
            </span>
          )}

          {shelfEntry && avgTimeLabel && (
            <span className="font-hud-mono shrink-0 inline-flex items-center gap-1 rounded-sm bg-[#06070A]/85 px-1.5 py-0.5 text-[10px] text-[#10B981]">
              <Clock className="h-2.5 w-2.5" />
              {avgTimeLabel}
            </span>
          )}
        </div>
      </button>

      {/* Corpo de informações HUD */}
      <div className="p-3 flex-1 flex flex-col justify-between gap-2.5 bg-[#0D1017]">
        <div className="space-y-2">
          <div>
            <button
              type="button"
              onClick={() => onInspect(game)}
              className="w-full text-left focus:outline-none"
            >
              <h3
                title={game.title}
                className="text-sm font-semibold leading-snug text-zinc-100 line-clamp-1 group-hover:text-[#38BDF8] transition-colors"
              >
                {game.title}
              </h3>
            </button>
            {game.developer && (
              <p className="truncate text-[11px] text-zinc-400 mt-0.5">
                {game.developer}
              </p>
            )}
          </div>

          {/* Telemetria inline: duração média para zerar */}
          <div className="font-hud-mono flex items-center justify-between gap-2 border-y border-white/[0.06] py-1.5 text-[10px]">
            <span className="inline-flex items-center gap-1 text-zinc-400">
              <Clock className="h-3 w-3 text-[#10B981]" />
              {avgTimeLabel ? (
                <span className="text-zinc-200">Média {avgTimeLabel} p/ zerar</span>
              ) : (
                <span className="text-zinc-500">Duração N/D</span>
              )}
            </span>
            {game.releaseYear > 0 && (
              <span className="text-zinc-500">{game.releaseYear}</span>
            )}
          </div>

          {/* Plataformas de lançamento */}
          <div
            title={
              game.officialPlatforms.length > 0
                ? `Plataformas: ${game.officialPlatforms.join(", ")}`
                : "Plataformas não informadas"
            }
            className="flex flex-wrap items-center gap-1"
          >
            <Gamepad2 className="h-3 w-3 shrink-0 text-[#38BDF8]/80 mr-0.5" />
            {visiblePlatforms.length > 0 ? (
              <>
                {visiblePlatforms.map((platform) => (
                  <span
                    key={platform}
                    className="font-hud-mono rounded-sm border border-white/[0.08] bg-[#06070A] px-1.5 py-0.5 text-[10px] text-zinc-300"
                  >
                    {abbreviatePlatform(platform)}
                  </span>
                ))}
                {extraPlatformsCount > 0 && (
                  <span className="font-hud-mono rounded-sm border border-white/[0.06] bg-[#06070A] px-1.5 py-0.5 text-[10px] text-zinc-500">
                    +{extraPlatformsCount}
                  </span>
                )}
              </>
            ) : (
              <span className="font-hud-mono text-[10px] text-zinc-500">
                Multiplataforma
              </span>
            )}
          </div>
        </div>

        {/* Ações */}
        <div className="pt-0.5">
          {shelfEntry ? (
            <div className="flex items-center gap-1.5">
              <Link
                to={`/estante/${shelfTarget}`}
                className="flex-1 inline-flex items-center justify-center px-2 py-1.5 rounded-sm border border-[#8B5CF6]/45 bg-[#8B5CF6]/10 text-[11px] font-semibold text-[#C084FC] hover:bg-[#8B5CF6]/20 transition-colors truncate"
              >
                Na estante: {SHELF_STATUS_LABELS[shelfEntry.status]}
              </Link>
              <button
                type="button"
                onClick={() => onInspect(game)}
                aria-label={`Dossiê de ${game.title}`}
                className="inline-flex items-center justify-center rounded-sm border border-white/[0.08] bg-[#06070A] p-1.5 text-zinc-400 hover:border-[#38BDF8]/45 hover:text-[#38BDF8] transition-colors"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onInspect(game)}
              className="hud-cut-sm w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 border border-[#38BDF8]/50 bg-[#38BDF8]/18 hover:bg-[#38BDF8]/28 text-[11px] font-semibold text-white transition-colors"
            >
              <Plus className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>Adicionar à estante</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
