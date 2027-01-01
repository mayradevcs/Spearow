import { useState } from "react";
import { Check, Plus } from "lucide-react";
import type { CatalogGameDto, ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";
import type { CommunityHighlightsDto, FeaturedGameDto } from "../../../shared/api/highlightsApi";
import gtaArt from "../../../assets/gta6-arte.webp";

const LIST_NAMES: Record<ShelfStatusSlug, string> = {
  "jogando-agora": "Jogando",
  pausados: "Pausado",
  "quero-jogar": "Quero jogar",
  finalizados: "Zerado",
};

export interface FeaturedGameProps {
  game: FeaturedGameDto;
  shelf: ShelfEntryDto[];
  numbers?: CommunityHighlightsDto["featured"];
  onOpen: (entry: ShelfEntryDto) => void;
  onSearchIgdb: (query: string) => Promise<CatalogGameDto[]>;
  onAddToShelf: (payload: {
    gameId: string;
    game: CatalogGameDto;
    platform: string;
    status: ShelfStatusSlug;
  }) => Promise<void>;
}

export function FeaturedGame({ game: { igdbId, title, artUrl }, shelf, numbers, onOpen, onSearchIgdb, onAddToShelf }: FeaturedGameProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const onShelf = shelf.find(
    (e) => (igdbId > 0 && e.igdbId === igdbId) || e.title.toLowerCase() === title.toLowerCase()
  );
  const counts = [
    { total: numbers?.playingNow ?? 0, label: "jogando agora", color: "text-[#34D399]" },
    { total: numbers?.completed ?? 0, label: "zeraram", color: "text-white" },
    { total: numbers?.wantToPlay ?? 0, label: "querem jogar", color: "text-white" },
  ].filter((c) => c.total > 0);

  const wantToPlay = async () => {
    setIsAdding(true);
    setHasFailed(false);
    try {
      const results = await onSearchIgdb(title);
      const game =
        results.find((g) => igdbId > 0 && g.igdbId === igdbId) ??
        results.find((g) => g.title.toLowerCase() === title.toLowerCase());
      if (!game) throw new Error("Destaque não encontrado no catálogo.");
      await onAddToShelf({ gameId: game.id, game, platform: "", status: "quero-jogar" });
    } catch {
      setHasFailed(true);
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <section aria-labelledby="featured-game" className="relative mx-[calc(50%-50vw)] -mt-4 sm:-mt-6">
      <img
        src={artUrl ?? gtaArt}
        alt={artUrl ? `Arte de ${title}` : "Jason e Lucia em Vice City, arte oficial de Grand Theft Auto VI"}
        className={`h-[300px] w-full select-none object-cover ${artUrl ? "object-top" : "object-[62%_top]"} sm:h-[420px] xl:h-[540px] 2xl:h-[640px] [mask-image:linear-gradient(to_bottom,black_35%,rgb(0_0_0/0.7)_55%,rgb(0_0_0/0.35)_70%,rgb(0_0_0/0.1)_83%,transparent_95%)]`}
      />
      <div className="relative -mt-6 flex flex-col items-center gap-3 px-4 text-center sm:-mt-10">
        <p className="font-hud-mono text-xs uppercase tracking-wider text-[#D8B4FE]">Jogo do momento</p>
        <div aria-hidden className="-my-1.5 w-72 overflow-hidden py-0.5 [mask-image:linear-gradient(to_right,transparent,black_30%,black_70%,transparent)]">
          <span className="comet" />
        </div>
        <h1 id="featured-game" className="text-3xl font-bold text-white sm:text-4xl">
          {title}
        </h1>
        {counts.length > 0 && (
          <ul className="font-hud-mono flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-zinc-400">
            {counts.map((c) => (
              <li key={c.label}>
                <span className={`font-bold ${c.color}`}>{c.total}</span> {c.label}
              </li>
            ))}
          </ul>
        )}
        {onShelf ? (
          <button
            type="button"
            onClick={() => onOpen(onShelf)}
            className="hud-cut-sm inline-flex items-center gap-1.5 bg-white/[0.08] px-4 py-2 text-xs font-semibold text-white hover:bg-white/[0.14]"
          >
            <Check className="h-3.5 w-3.5" />
            Na sua estante · {LIST_NAMES[onShelf.status]}
          </button>
        ) : (
          <button
            type="button"
            disabled={isAdding}
            onClick={() => void wantToPlay()}
            className="botao-principal inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold [--cor:#a78bfa] disabled:opacity-45"
          >
            <Plus className="h-3.5 w-3.5" />
            {isAdding ? "Adicionando..." : "Quero jogar"}
          </button>
        )}
        {hasFailed && (
          <p role="alert" className="text-xs text-rose-300">
            Não foi possível adicionar agora. Tente de novo.
          </p>
        )}
      </div>
    </section>
  );
}
