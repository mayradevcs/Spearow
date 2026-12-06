import { useState } from "react";
import { Link } from "react-router-dom";
import type { CatalogGameDto, ShelfEntryDto, ShelfStatusSlug } from "../../shared/api/types";

export interface CatalogPageProps {
  catalog: CatalogGameDto[];
  shelf: ShelfEntryDto[];
  onAddToShelf: (payload: {
    gameId: string;
    platform: string;
    status: Exclude<ShelfStatusSlug, "finalizados">;
  }) => Promise<void>;
}

const STATUS_LABELS: Record<ShelfStatusSlug, string> = {
  "jogando-agora": "Jogando Agora",
  "quero-jogar": "Quero Jogar",
  finalizados: "Finalizado",
  abandonados: "Abandonado",
};

export function CatalogPage({ catalog, shelf, onAddToShelf }: CatalogPageProps) {
  const [openGameId, setOpenGameId] = useState<string | null>(null);
  const [selectedPlatform, setSelectedPlatform] = useState<string>("");
  const [selectedStatus, setSelectedStatus] =
    useState<Exclude<ShelfStatusSlug, "finalizados">>("quero-jogar");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-zinc-100">Catálogo de Campanhas</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Apenas jogos principais com campanha single-player.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {catalog.map((game) => {
          const shelfEntry = shelf.find((s) => s.gameId === game.id);
          const isAdding = openGameId === game.id;

          return (
            <article
              key={game.id}
              className="rounded-xl border border-zinc-800 bg-zinc-900/70 overflow-hidden flex flex-col"
            >
              <div className="relative h-44 bg-zinc-800">
                <img
                  src={game.coverUrl}
                  alt={game.title}
                  className="h-full w-full object-cover"
                />
                {shelfEntry && (
                  <span className="absolute top-2 right-2 px-2.5 py-1 rounded-full bg-zinc-950/85 border border-violet-500/40 text-[11px] font-semibold text-violet-200">
                    {STATUS_LABELS[shelfEntry.status]}
                  </span>
                )}
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-zinc-100">{game.title}</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {game.releaseYear} • {game.genres.join(", ")}
                  </p>
                </div>

                {shelfEntry ? (
                  <Link
                    to={`/estante/${shelfEntry.status}`}
                    className="inline-flex items-center justify-center px-3 py-2 rounded-lg border border-violet-500/40 bg-violet-500/10 text-xs font-semibold text-violet-200 hover:bg-violet-500/20"
                  >
                    Na estante: {STATUS_LABELS[shelfEntry.status]}
                  </Link>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (isAdding) {
                          setOpenGameId(null);
                        } else {
                          setSelectedPlatform(game.availableShelfPlatforms[0] ?? "Emulador");
                          setSelectedStatus("quero-jogar");
                          setOpenGameId(game.id);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
                    >
                      Adicionar à estante
                    </button>

                    {isAdding && (
                      <form
                        className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 space-y-2"
                        onSubmit={async (e) => {
                          e.preventDefault();
                          await onAddToShelf({
                            gameId: game.id,
                            platform: selectedPlatform,
                            status: selectedStatus,
                          });
                          setOpenGameId(null);
                        }}
                      >
                        <select
                          aria-label="Plataforma"
                          value={selectedPlatform}
                          onChange={(e) => setSelectedPlatform(e.target.value)}
                          className="w-full rounded bg-zinc-900 border border-zinc-700 px-2 py-1.5 text-xs"
                        >
                          {game.availableShelfPlatforms.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Status inicial"
                          value={selectedStatus}
                          onChange={(e) =>
                            setSelectedStatus(
                              e.target.value as Exclude<ShelfStatusSlug, "finalizados">
                            )
                          }
                          className="w-full rounded bg-zinc-900 border border-zinc-700 px-2 py-1.5 text-xs"
                        >
                          <option value="quero-jogar">Quero Jogar</option>
                          <option value="jogando-agora">Jogando Agora</option>
                          <option value="abandonados">Abandonados</option>
                        </select>
                        <button
                          type="submit"
                          className="w-full rounded bg-emerald-600 hover:bg-emerald-500 py-1.5 text-xs font-semibold text-white"
                        >
                          Confirmar
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
