import type { CatalogGameDto, ShelfEntryDto } from "../../../shared/api/types";

/** A janela do catálogo espera um jogo do catálogo; a estante e o feed guardam só parte dele. */
export type GameRef = Omit<Partial<ShelfEntryDto>, "coverUrl"> & { gameId: string; title: string; coverUrl?: string | null };

export function toCatalogGame(game: GameRef): CatalogGameDto {
  const platforms = game.platforms?.length ? game.platforms : game.platform ? [game.platform] : [];
  return {
    ...game,
    id: game.gameId,
    igdbId: game.igdbId ?? 0,
    coverUrl: game.coverUrl ?? "",
    releaseYear: game.releaseYear ?? 0,
    genres: game.genres ?? [],
    platforms,
    officialPlatforms: game.officialPlatforms ?? platforms,
    availableShelfPlatforms: platforms,
    registeredPlatforms: game.registeredPlatforms ?? [],
    themes: game.themes ?? [],
    gameModes: [],
  };
}

/** O jogo do catálogo pode ainda não ter o id da estante; o do IGDB serve para reconhecê-lo. */
export function findOnShelf(shelf: ShelfEntryDto[], game: CatalogGameDto): ShelfEntryDto | undefined {
  return shelf.find((e) => e.gameId === game.id || (game.igdbId > 0 && e.igdbId === game.igdbId));
}
