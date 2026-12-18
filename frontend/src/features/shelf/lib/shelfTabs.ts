import type { ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";

export type ShelfTabKey =
  | "jogando-agora"
  | "pausados"
  | "quero-jogar"
  | "zerados";

export interface ShelfTabConfig {
  key: ShelfTabKey;
  slug: string;
  label: string;
  matchStatus: ShelfStatusSlug;
}

export const SHELF_TABS: ShelfTabConfig[] = [
  {
    key: "jogando-agora",
    slug: "jogando-agora",
    label: "Jogando Agora",
    matchStatus: "jogando-agora",
  },
  {
    key: "pausados",
    slug: "pausados",
    label: "Pausado",
    matchStatus: "pausados",
  },
  {
    key: "quero-jogar",
    slug: "quero-jogar",
    label: "Quero Jogar",
    matchStatus: "quero-jogar",
  },
  {
    key: "zerados",
    slug: "zerados",
    label: "Zerados",
    matchStatus: "finalizados",
  },
];

export function resolveActiveTab(statusSlug?: string): ShelfTabKey {
  if (statusSlug === "pausados" || statusSlug === "pausado") return "pausados";
  if (statusSlug === "quero-jogar") return "quero-jogar";
  if (
    statusSlug === "zerado" ||
    statusSlug === "zerados" ||
    statusSlug === "finalizados"
  ) {
    return "zerados";
  }
  return "jogando-agora";
}

function matchesShelfTab(
  entry: ShelfEntryDto,
  matchStatus: ShelfStatusSlug
): boolean {
  if (matchStatus === "finalizados") {
    return (
      entry.status === "finalizados" ||
      (entry.runs?.some((run) => run.status === "finalizados") ?? false)
    );
  }
  return entry.status === matchStatus;
}

export function computeShelfTabSummary(
  effectiveShelf: ShelfEntryDto[],
  activeTab: ShelfTabKey,
  showingAbandoned: boolean
) {
  const currentTabConfig =
    SHELF_TABS.find((t) => t.key === activeTab) ?? SHELF_TABS[0]!;
  const abandonedEntries = effectiveShelf.filter(
    (e) => e.status === "abandonados"
  );

  const tabCounts: Record<ShelfTabKey, number> = {
    "jogando-agora": 0,
    pausados: 0,
    "quero-jogar": 0,
    zerados: 0,
  };
  for (const tab of SHELF_TABS) {
    tabCounts[tab.key] = effectiveShelf.filter((e) =>
      matchesShelfTab(e, tab.matchStatus)
    ).length;
  }

  const tabEntries =
    showingAbandoned && abandonedEntries.length > 0
      ? abandonedEntries
      : effectiveShelf.filter((e) =>
          matchesShelfTab(e, currentTabConfig.matchStatus)
        );

  return {
    currentTabConfig,
    abandonedEntries,
    tabCounts,
    tabEntries,
  };
}
