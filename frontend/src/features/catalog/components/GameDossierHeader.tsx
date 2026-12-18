import * as Dialog from "@radix-ui/react-dialog";
import { Award, X } from "lucide-react";
import type { CatalogGameDto } from "../../../shared/api/types";
import { formatUnreleasedTag } from "../../../shared/constants/shelfStatus";

interface GameDossierHeaderProps {
  game: CatalogGameDto;
}

export function GameDossierHeader({ game }: GameDossierHeaderProps) {
  const beforeRatingParts: string[] = [];
  if (game.releaseYear > 0) {
    beforeRatingParts.push(String(game.releaseYear));
  }
  if (game.developer) {
    beforeRatingParts.push(game.developer);
  }
  const platformsLabel =
    game.officialPlatforms.length > 0
      ? `${game.officialPlatforms.length} ${
          game.officialPlatforms.length === 1 ? "plataforma" : "plataformas"
        }`
      : null;
  const hasMeta =
    beforeRatingParts.length > 0 ||
    game.criticRating != null ||
    Boolean(platformsLabel);

  return (
    <div className="relative shrink-0 overflow-hidden border-b border-white/[0.08] px-5 pb-5 pt-6 sm:px-6 sm:pb-6 sm:pt-7">
      {game.coverUrl && (
        <img
          src={game.coverUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 left-0 h-72 w-full scale-125 object-cover blur-3xl opacity-20"
        />
      )}

      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-hud-mono text-[10px] font-semibold uppercase tracking-widest text-[#38BDF8]">
            [ DOSSIÊ DA CAMPANHA ]
          </p>
          <Dialog.Title className="mt-1 text-2xl sm:text-3xl font-bold text-zinc-100 leading-tight">
            {game.title}
          </Dialog.Title>
          <Dialog.Description className="sr-only">
            Detalhes da campanha, plataformas de lançamento, duração média para
            zerar e opções para adicionar à sua estante.
          </Dialog.Description>

          {(hasMeta || game.isUnreleased) && (
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
              {beforeRatingParts.length > 0 && (
                <span>{beforeRatingParts.join(" · ")}</span>
              )}
              {game.criticRating != null && (
                <>
                  {beforeRatingParts.length > 0 && (
                    <span aria-hidden="true">·</span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Award className="inline-block h-3.5 w-3.5 shrink-0 text-amber-400/90" />
                    <span>{game.criticRating}/100 Crítica</span>
                  </span>
                </>
              )}
              {platformsLabel && (
                <>
                  {(beforeRatingParts.length > 0 ||
                    game.criticRating != null) && (
                    <span aria-hidden="true">·</span>
                  )}
                  <span>{platformsLabel}</span>
                </>
              )}
              {game.isUnreleased && (
                <span className="inline-flex items-center rounded-md bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-200 ring-1 ring-amber-400/30">
                  {formatUnreleasedTag(game.releaseYear, game.firstReleaseDate)}
                </span>
              )}
            </div>
          )}
        </div>

        <Dialog.Close
          aria-label="Fechar detalhes do jogo"
          className="shrink-0 rounded-lg border border-white/10 bg-[#161C2B] p-1.5 text-zinc-400 hover:border-[#38BDF8]/50 hover:text-zinc-100 transition-colors"
        >
          <X className="h-4 w-4" />
        </Dialog.Close>
      </div>
    </div>
  );
}
