import {
  ArchiveX,
  Bookmark,
  Gamepad2,
  PauseCircle,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import type { CompletionTier, ShelfStatusSlug } from "../api/types";

export const MAX_CHECKPOINT_LENGTH = 140;

export interface ShelfStatusMeta {
  slug: ShelfStatusSlug;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
  dotClass: string;
  triggerClass: string;
  iconWrapClass: string;
  activeOptionClass: string;
  badgeClass: string;
}

export const SHELF_STATUS_ITEMS: ShelfStatusMeta[] = [
  {
    slug: "jogando-agora",
    label: "Jogando Agora",
    shortLabel: "Jogando",
    description: "Campanha ativa",
    icon: Gamepad2,
    dotClass: "bg-[#10B981]",
    triggerClass:
      "border-[#10B981]/35 bg-[#10B981]/[0.08] text-[#6EE7B7] hover:border-[#10B981]/60 hover:bg-[#10B981]/[0.14]",
    iconWrapClass: "bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30",
    activeOptionClass: "bg-[#10B981]/12 border-[#10B981]/35 text-white",
    badgeClass: "border-[#10B981]/40 bg-[#10B981]/15 text-[#6EE7B7]",
  },
  {
    slug: "pausados",
    label: "Pausado",
    shortLabel: "Pausado",
    description: "Pausa sem culpa com checkpoint",
    icon: PauseCircle,
    dotClass: "bg-[#F59E0B]",
    triggerClass:
      "border-[#F59E0B]/35 bg-[#F59E0B]/[0.08] text-[#FCD34D] hover:border-[#F59E0B]/60 hover:bg-[#F59E0B]/[0.14]",
    iconWrapClass: "bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/30",
    activeOptionClass: "bg-[#F59E0B]/12 border-[#F59E0B]/35 text-white",
    badgeClass: "border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#FCD34D]",
  },
  {
    slug: "quero-jogar",
    label: "Quero Jogar",
    shortLabel: "Na fila",
    description: "Próximas campanhas",
    icon: Bookmark,
    dotClass: "bg-[#38BDF8]",
    triggerClass:
      "border-[#38BDF8]/35 bg-[#38BDF8]/[0.08] text-[#7DD3FC] hover:border-[#38BDF8]/60 hover:bg-[#38BDF8]/[0.14]",
    iconWrapClass: "bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/30",
    activeOptionClass: "bg-[#38BDF8]/12 border-[#38BDF8]/35 text-white",
    badgeClass: "border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#7DD3FC]",
  },
  {
    slug: "finalizados",
    label: "Zerado",
    shortLabel: "Zerado",
    description: "Já zerei este jogo",
    icon: Trophy,
    dotClass: "bg-[#8B5CF6]",
    triggerClass:
      "border-[#8B5CF6]/40 bg-[#8B5CF6]/[0.1] text-[#C4B5FD] hover:border-[#8B5CF6]/65 hover:bg-[#8B5CF6]/[0.16]",
    iconWrapClass: "bg-[#8B5CF6]/18 text-[#C4B5FD] border-[#8B5CF6]/35",
    activeOptionClass: "bg-[#8B5CF6]/15 border-[#8B5CF6]/40 text-white",
    badgeClass: "border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-[#C4B5FD]",
  },
  {
    slug: "abandonados",
    label: "Abandonado",
    shortLabel: "Abandonado",
    description: "Deixado de lado",
    icon: ArchiveX,
    dotClass: "bg-zinc-400",
    triggerClass:
      "border-white/[0.12] bg-white/[0.04] text-zinc-300 hover:border-white/25 hover:bg-white/[0.08]",
    iconWrapClass: "bg-white/[0.06] text-zinc-400 border-white/[0.1]",
    activeOptionClass: "bg-white/[0.08] border-white/[0.16] text-white",
    badgeClass: "border-white/15 bg-white/[0.06] text-zinc-300",
  },
];

export function getShelfStatusMeta(status: ShelfStatusSlug): ShelfStatusMeta {
  return (
    SHELF_STATUS_ITEMS.find((item) => item.slug === status) ??
    SHELF_STATUS_ITEMS[0]!
  );
}

export function formatUnreleasedTag(
  releaseYear?: number | null,
  firstReleaseDate?: string | null
): string {
  if (releaseYear && releaseYear > 0) {
    return `Em breve · ${releaseYear}`;
  }
  if (firstReleaseDate) {
    const parsed = new Date(firstReleaseDate);
    if (!Number.isNaN(parsed.getTime())) {
      return `Em breve · ${parsed.getUTCFullYear()}`;
    }
  }
  return "Em breve";
}

export function isStatusDisabledForUnreleased(
  status: ShelfStatusSlug,
  isUnreleased?: boolean
): boolean {
  return Boolean(isUnreleased) && status !== "quero-jogar";
}

export const SHELF_STATUS_LABELS: Record<ShelfStatusSlug, string> = {
  "jogando-agora": "Jogando Agora",
  "quero-jogar": "Quero Jogar",
  pausados: "Pausado",
  finalizados: "Zerado",
  abandonados: "Abandonado",
};

export interface StatusCardVisual {
  accentBar: string;
  badgeText: string;
  badgeBg: string;
  tagLabel: string;
  hoverBorder: string;
}

export const STATUS_CARD_VISUAL: Record<ShelfStatusSlug, StatusCardVisual> = {
  "jogando-agora": {
    accentBar: "bg-[#10B981]",
    badgeText: "text-[#6EE7B7]",
    badgeBg: "border-[#10B981]/35 bg-[#10B981]/12",
    tagLabel: "Jogando",
    hoverBorder: "hover:border-[#10B981]/45",
  },
  pausados: {
    accentBar: "bg-[#F59E0B]",
    badgeText: "text-[#FCD34D]",
    badgeBg: "border-[#F59E0B]/35 bg-[#F59E0B]/12",
    tagLabel: "Pausado",
    hoverBorder: "hover:border-[#F59E0B]/45",
  },
  "quero-jogar": {
    accentBar: "bg-[#38BDF8]",
    badgeText: "text-[#7DD3FC]",
    badgeBg: "border-[#38BDF8]/35 bg-[#38BDF8]/12",
    tagLabel: "Na fila",
    hoverBorder: "hover:border-[#38BDF8]/45",
  },
  finalizados: {
    accentBar: "bg-[#8B5CF6]",
    badgeText: "text-[#C4B5FD]",
    badgeBg: "border-[#8B5CF6]/40 bg-[#8B5CF6]/15",
    tagLabel: "Zerado",
    hoverBorder: "hover:border-[#8B5CF6]/45",
  },
  abandonados: {
    accentBar: "bg-zinc-600",
    badgeText: "text-zinc-300",
    badgeBg: "border-white/15 bg-white/[0.06]",
    tagLabel: "Abandonado",
    hoverBorder: "hover:border-white/25",
  },
};

export const COMPLETED_TIER_LABEL: Record<CompletionTier, string> = {
  None: "Zerado",
  MainStory: "História Principal",
  Explorer: "História + Extras",
  Platinum: "100% / Platina",
};

export const COMPLETION_TIER_OPTIONS: Array<{
  value: Exclude<CompletionTier, "None">;
  label: string;
  description: string;
  tierMultiplier: string;
}> = [
  {
    value: "MainStory",
    label: "História Principal",
    description: "Foco nos objetivos principais até os créditos.",
    tierMultiplier: "1.0x XP",
  },
  {
    value: "Explorer",
    label: "História + Extras",
    description: "Campanha com missões secundárias e exploração.",
    tierMultiplier: "1.3x XP",
  },
  {
    value: "Platinum",
    label: "100% / Platina",
    description: "Todas as conquistas, troféus e conteúdos finais.",
    tierMultiplier: "1.6x XP",
  },
];
