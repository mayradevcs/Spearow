import type { CatalogGameDto, ShelfEntryDto } from "../api/types";

export function findOnShelf(shelf: ShelfEntryDto[], game: CatalogGameDto): ShelfEntryDto | undefined {
  return shelf.find((e) => e.gameId === game.id || (game.igdbId > 0 && e.igdbId === game.igdbId));
}
