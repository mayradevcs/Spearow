import type { ReactNode } from "react";
import { Clock, Gamepad2, Layers } from "lucide-react";
import type { CatalogGameDto, ShelfEntryDto } from "../../../shared/api/types";
import { SHELF_STATUS_LABELS } from "../../../shared/constants/shelfStatus";

interface GameDossierMetaProps {
  game: CatalogGameDto;
  shelfEntry?: ShelfEntryDto;
  mainStoryLabel: string | null;
  explorerLabel: string | null;
  completionistLabel: string | null;
  hasAnyDuration: boolean;
  children?: ReactNode;
}

export function GameDossierMeta({
  game,
  shelfEntry,
  mainStoryLabel,
  explorerLabel,
  completionistLabel,
  hasAnyDuration,
  children,
}: GameDossierMetaProps) {
  const franchiseLabel =
    game.franchiseName?.trim() || game.collectionName?.trim() || null;

  return (
    <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6">
      <div className="space-y-4">
        <div className="aspect-[3/4] w-44 md:w-full mx-auto overflow-hidden rounded-lg border border-white/10 bg-[#0B0F17] shadow-lg">
          {game.coverUrl ? (
            <img
              src={game.coverUrl}
              alt={game.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm text-zinc-500">
              SEM CAPA
            </div>
          )}
        </div>

        {shelfEntry && (
          <div className="rounded-lg border border-[#8B5CF6]/45 bg-[#8B5CF6]/10 px-3 py-2 text-center">
            <p className="font-hud-mono text-[10px] uppercase tracking-wider text-[#C084FC]">
              Na sua estante
            </p>
            <p className="mt-0.5 text-xs font-semibold text-white">
              {SHELF_STATUS_LABELS[shelfEntry.status]}
              {shelfEntry.status === "finalizados" &&
              (shelfEntry.completionYear ??
                shelfEntry.completion?.completionYear)
                ? ` em ${
                    shelfEntry.completionYear ??
                    shelfEntry.completion?.completionYear
                  }`
                : ""}{" "}
              • {shelfEntry.platform}
            </p>
          </div>
        )}

        {franchiseLabel && (
          <div className="space-y-1">
            <p className="font-hud-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              FRANQUIA / COLEÇÃO
            </p>
            <p className="text-xs font-medium text-zinc-200">
              {franchiseLabel}
            </p>
          </div>
        )}

        <div className="space-y-1">
          <p className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            <Gamepad2 className="h-3 w-3 text-slate-400" />
            <span>LANÇADO PARA</span>
          </p>
          <p className="text-xs leading-relaxed text-slate-400">
            {game.officialPlatforms.length > 0
              ? game.officialPlatforms.join(" · ")
              : "Plataformas não especificadas"}
          </p>
        </div>
      </div>

      <div className="space-y-5 min-w-0">
        <div className="space-y-1.5">
          <p className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            <Layers className="h-3 w-3 text-[#38BDF8]" />
            <span>GÊNEROS &amp; MARCADORES</span>
          </p>
          {game.genres.length > 0 || game.themes.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {game.genres.map((genre) => (
                <span
                  key={`genre-${genre}`}
                  className="font-hud-mono rounded-md border border-sky-400/20 bg-slate-800/70 px-2.5 py-0.5 text-[11px] font-medium text-sky-200/90"
                >
                  {genre}
                </span>
              ))}
              {game.themes.map((theme) => (
                <span
                  key={`theme-${theme}`}
                  className="font-hud-mono rounded-md border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-2.5 py-0.5 text-[11px] text-[#D8B4FE]/90"
                >
                  {theme}
                </span>
              ))}
            </div>
          ) : (
            <span className="font-hud-mono text-xs text-zinc-500">
              Gênero não informado
            </span>
          )}
        </div>

        <div className="space-y-1.5">
          <p className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            <Clock className="h-3 w-3 text-[#10B981]" />
            <span>ESTIMATIVA DE CAMPANHA</span>
          </p>

          {hasAnyDuration ? (
            <div className="font-hud-mono flex flex-wrap items-center divide-x divide-white/[0.08] rounded-lg border border-white/10 bg-[#161C2B]">
              <div className="flex-1 min-w-[100px] px-3 py-2">
                <span className="block text-[10px] uppercase text-zinc-500">
                  História
                </span>
                <span className="text-sm font-semibold text-zinc-200">
                  {mainStoryLabel ?? "—"}
                </span>
              </div>
              <div className="flex-1 min-w-[100px] px-3 py-2">
                <span className="block text-[10px] uppercase text-zinc-500">
                  Explorador
                </span>
                <span className="text-sm font-semibold text-[#10B981]">
                  {explorerLabel ?? "—"}
                </span>
              </div>
              <div className="flex-1 min-w-[100px] px-3 py-2">
                <span className="block text-[10px] uppercase text-zinc-500">
                  100% / Platina
                </span>
                <span className="text-sm font-semibold text-[#C084FC]">
                  {completionistLabel ?? "—"}
                </span>
              </div>
            </div>
          ) : (
            <p className="font-hud-mono rounded-lg border border-white/[0.08] bg-[#161C2B] px-3 py-2 text-xs text-zinc-500">
              Ainda sem estimativa média de conclusão registrada.
            </p>
          )}
        </div>

        {game.summary && (
          <div className="space-y-1">
            <p className="font-hud-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              SOBRE A CAMPANHA
            </p>
            <p className="text-xs leading-relaxed text-zinc-300 line-clamp-4">
              {game.summary}
            </p>
          </div>
        )}

        {children}
      </div>
    </div>
  );
}
