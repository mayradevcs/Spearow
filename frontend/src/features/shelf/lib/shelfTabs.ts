import {
  Bookmark,
  Gamepad2,
  PauseCircle,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import type { ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";
import { isPlatinumEntry, isReplayEntry } from "../../../shared/lib/campaignRuns";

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
  icon: LucideIcon;
  activeTextClass: string;
  activePillClass: string;
  ambientOrbClass: string;
  subtitle: string;
}

export const SHELF_TABS: ShelfTabConfig[] = [
  {
    key: "jogando-agora",
    slug: "jogando-agora",
    label: "Jogando Agora",
    matchStatus: "jogando-agora",
    icon: Gamepad2,
    activeTextClass: "text-[#6EE7B7]",
    activePillClass: "border-[#10B981]/50 bg-[#10B981]/15",
    ambientOrbClass: "bg-[#10B981]/12",
    subtitle: "Suas campanhas ativas e o último checkpoint de cada jornada.",
  },
  {
    key: "pausados",
    slug: "pausados",
    label: "Pausado",
    matchStatus: "pausados",
    icon: PauseCircle,
    activeTextClass: "text-[#FCD34D]",
    activePillClass: "border-[#F59E0B]/50 bg-[#F59E0B]/15",
    ambientOrbClass: "bg-[#F59E0B]/12",
    subtitle:
      "Campanhas em pausa sem culpa — seu último checkpoint fica salvo para quando você voltar.",
  },
  {
    key: "quero-jogar",
    slug: "quero-jogar",
    label: "Quero Jogar",
    matchStatus: "quero-jogar",
    icon: Bookmark,
    activeTextClass: "text-[#7DD3FC]",
    activePillClass: "border-[#38BDF8]/45 bg-[#38BDF8]/15",
    ambientOrbClass: "bg-[#38BDF8]/12",
    subtitle: "Sua fila curada de próximas histórias para começar sem pressa.",
  },
  {
    key: "zerados",
    slug: "zerados",
    label: "Zerados",
    matchStatus: "finalizados",
    icon: Trophy,
    activeTextClass: "text-[#D8B4FE]",
    activePillClass: "border-[#8B5CF6]/50 bg-[#8B5CF6]/18",
    ambientOrbClass: "bg-[#8B5CF6]/14",
    subtitle: "Sua galeria pessoal de campanhas concluídas ao longo dos anos.",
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

export function matchesShelfTab(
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
    tabReplaysCount: tabEntries.filter(isReplayEntry).length,
    tabPlatinumCount: tabEntries.filter(isPlatinumEntry).length,
    totalMinutesInTab: tabEntries.reduce((sum, e) => sum + e.totalMinutes, 0),
  };
}
