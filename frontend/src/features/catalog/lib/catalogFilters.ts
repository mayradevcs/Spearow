import type { CatalogGameDto } from "../../../shared/api/types";
import { isCooperative } from "./dossierHelpers";

export const DURATIONS = [
  { value: "curtos", label: "Curtos (até 12h)", fits: (hours: number) => hours <= 12 },
  { value: "medios", label: "Médios (12h a 40h)", fits: (hours: number) => hours > 12 && hours <= 40 },
  { value: "longos", label: "Longos (40h+)", fits: (hours: number) => hours > 40 },
];
export const MODES = [
  { value: "solo", label: "Só um jogador" },
  { value: "coop", label: "Cooperativo" },
];
export const SORTS = [
  { value: "populares", label: "Mais populares" },
  { value: "novos", label: "Mais recentes" },
  { value: "curtos", label: "Mais curtos" },
];
export const NO_FILTERS = { platform: "all", year: "all", duration: "all", mode: "all" };

export type CatalogFilters = typeof NO_FILTERS;

export function applyCatalogFilters(games: CatalogGameDto[], filters: CatalogFilters, sort: string): CatalogGameDto[] {
  const duration = DURATIONS.find((d) => d.value === filters.duration);
  const list = games.filter(
    (game) =>
      (filters.platform === "all" || game.officialPlatforms.includes(filters.platform)) &&
      (filters.year === "all" || String(game.releaseYear) === filters.year) &&
      (!duration || Boolean(game.mainStoryMinutes && duration.fits(game.mainStoryMinutes / 60))) &&
      (filters.mode === "all" || isCooperative(game) === (filters.mode === "coop"))
  );
  if (sort === "novos") return [...list].sort((a, b) => b.releaseYear - a.releaseYear);
  if (sort === "curtos") {
    return [...list].sort((a, b) => (a.mainStoryMinutes ?? Infinity) - (b.mainStoryMinutes ?? Infinity));
  }
  return list;
}
