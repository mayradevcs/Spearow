export type ShelfDateFilterValue =
  | "all"
  | "recent-2020s"
  | "decade-2010s"
  | "classics"
  | "active-30d"
  | "no-sessions"
  | `release:${number}`
  | `completed:${number}`;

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
  | "style:horror-survival"
  | `platform:${string}`;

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
  dateFilter: ShelfDateFilterValue;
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
  dateFilter: "all",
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

export function getDateFilterLabel(value: ShelfDateFilterValue): string {
  if (value === "all") return "Data";
  if (value === "recent-2020s") return "2020+";
  if (value === "decade-2010s") return "Anos 2010";
  if (value === "classics") return "Clássicos";
  if (value === "active-30d") return "Últimos 30d";
  if (value === "no-sessions") return "Sem sessões";
  if (value.startsWith("release:")) return `Ano ${value.slice("release:".length)}`;
  if (value.startsWith("completed:")) return `Zerado ${value.slice("completed:".length)}`;
  return "Data";
}

export function getGameTypeFilterLabel(value: ShelfGameTypeFilterValue): string {
  if (value === "all") return "Tipo de jogo";
  if (value === "duration:short") return "Curto (≤10h)";
  if (value === "duration:medium") return "Médio (10–30h)";
  if (value === "duration:long") return "Longo (30h+)";
  if (value.startsWith("platform:")) return value.slice("platform:".length);
  const found = STYLE_LABELS.find((s) => s.value === value);
  return found ? found.label : "Tipo de jogo";
}

export function getSortLabel(value: ShelfSortOption): string {
  return (
    SHELF_SORT_OPTIONS.find((opt) => opt.value === value)?.label ??
    "Atividade recente"
  );
}
