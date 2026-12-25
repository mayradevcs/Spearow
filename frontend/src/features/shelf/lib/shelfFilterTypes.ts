export type ShelfViewMode = "grid" | "list";

export type ShelfGameTypeFilterValue =
  | "all"
  | "duration:short"
  | "duration:medium"
  | "duration:long"
  | "style:indie"
  | "style:rpg"
  | "style:action-adventure"
  | "style:strategy"
  | "style:platform-metroidvania"
  | "style:horror-survival";

export type ShelfSortOption =
  | "recent"
  | "most-played"
  | "release-desc"
  | "release-asc"
  | "title-asc"
  | "shortest-ttb";

export interface ShelfFilterState {
  query: string;
  platform: string;
  genre: string;
  theme: string;
  developer: string;
  franchise: string;
  gameType: ShelfGameTypeFilterValue;
  sortBy: ShelfSortOption;
}

export const DEFAULT_SHELF_FILTERS: ShelfFilterState = {
  query: "",
  platform: "all",
  genre: "all",
  theme: "all",
  developer: "all",
  franchise: "all",
  gameType: "all",
  sortBy: "recent",
};

export interface FilterOptionItem {
  value: string;
  label: string;
  count?: number;
  hint?: string;
}

export interface FilterOptionGroup {
  label: string;
  options: FilterOptionItem[];
}

export const STYLE_LABELS: { value: ShelfGameTypeFilterValue; label: string }[] = [
  { value: "style:rpg", label: "RPG & Narrativa" },
  { value: "style:action-adventure", label: "Ação & Aventura" },
  { value: "style:platform-metroidvania", label: "Plataforma & Metroidvania" },
  { value: "style:indie", label: "Jogos Indie" },
  { value: "style:strategy", label: "Estratégia & Turnos" },
  { value: "style:horror-survival", label: "Terror & Sobrevivência" },
];

export const SHELF_SORT_OPTIONS: FilterOptionItem[] = [
  { value: "recent", label: "Atividade recente", hint: "Última sessão" },
  { value: "most-played", label: "Mais tempo jogado", hint: "Maior duração" },
  { value: "release-desc", label: "Lançamento (mais novo)" },
  { value: "release-asc", label: "Lançamento (mais antigo)" },
  { value: "title-asc", label: "Ordem alfabética (A–Z)" },
  { value: "shortest-ttb", label: "Mais rápido de zerar", hint: "Menor duração" },
];

export function getGameTypeFilterLabel(value: ShelfGameTypeFilterValue): string {
  if (value === "all") return "Tipo de jogo";
  if (value === "duration:short") return "Curto (≤12h)";
  if (value === "duration:medium") return "Médio (12–40h)";
  if (value === "duration:long") return "Longo (40h+)";
  const found = STYLE_LABELS.find((s) => s.value === value);
  return found ? found.label : "Tipo de jogo";
}

export function getSortLabel(value: ShelfSortOption): string {
  return (
    SHELF_SORT_OPTIONS.find((opt) => opt.value === value)?.label ??
    "Atividade recente"
  );
}
