import type { AvatarColor, BannerStyle } from "../../../shared/api/types";
import { CANONICAL_PLATFORMS } from "../../../shared/constants/platforms";

export interface ProfileThemeSpec {
  value: AvatarColor;
  label: string;
  swatch: string;
  hex: string;
  avatarGradient: string;
  avatarBorder: string;
  accentText: string;
  accentBadge: string;
  topBarGradient: string;
  radialAura: string;
}

export const PROFILE_THEMES: Record<AvatarColor, ProfileThemeSpec> = {
  violet: {
    value: "violet",
    label: "Roxo",
    swatch: "bg-[#8B5CF6]",
    hex: "#8B5CF6",
    avatarGradient: "from-[#8B5CF6] to-purple-700",
    avatarBorder: "border-[#8B5CF6]/70",
    accentText: "text-[#A78BFA]",
    accentBadge: "border-[#8B5CF6]/45 bg-[#8B5CF6]/15 text-[#C4B5FD]",
    topBarGradient: "from-[#8B5CF6] via-[#38BDF8] to-transparent",
    radialAura:
      "radial-gradient(circle at 14% 20%, rgba(139, 92, 246, 0.22), transparent 52%)",
  },
  indigo: {
    value: "indigo",
    label: "Ciano",
    swatch: "bg-[#38BDF8]",
    hex: "#38BDF8",
    avatarGradient: "from-[#38BDF8] to-indigo-700",
    avatarBorder: "border-[#38BDF8]/70",
    accentText: "text-[#38BDF8]",
    accentBadge: "border-[#38BDF8]/45 bg-[#38BDF8]/15 text-[#7DD3FC]",
    topBarGradient: "from-[#38BDF8] via-[#8B5CF6] to-transparent",
    radialAura:
      "radial-gradient(circle at 14% 20%, rgba(56, 189, 248, 0.22), transparent 52%)",
  },
  emerald: {
    value: "emerald",
    label: "Esmeralda",
    swatch: "bg-[#10B981]",
    hex: "#10B981",
    avatarGradient: "from-[#10B981] to-teal-700",
    avatarBorder: "border-[#10B981]/70",
    accentText: "text-[#34D399]",
    accentBadge: "border-[#10B981]/45 bg-[#10B981]/15 text-[#6EE7B7]",
    topBarGradient: "from-[#10B981] via-[#38BDF8] to-transparent",
    radialAura:
      "radial-gradient(circle at 14% 20%, rgba(16, 185, 129, 0.22), transparent 52%)",
  },
  fuchsia: {
    value: "fuchsia",
    label: "Fúcsia",
    swatch: "bg-fuchsia-500",
    hex: "#D946EF",
    avatarGradient: "from-fuchsia-500 to-pink-700",
    avatarBorder: "border-fuchsia-400/70",
    accentText: "text-fuchsia-300",
    accentBadge: "border-fuchsia-400/45 bg-fuchsia-500/15 text-fuchsia-200",
    topBarGradient: "from-fuchsia-500 via-[#8B5CF6] to-transparent",
    radialAura:
      "radial-gradient(circle at 14% 20%, rgba(217, 70, 239, 0.22), transparent 52%)",
  },
  amber: {
    value: "amber",
    label: "Âmbar",
    swatch: "bg-amber-400",
    hex: "#F59E0B",
    avatarGradient: "from-amber-400 to-orange-600",
    avatarBorder: "border-amber-400/70",
    accentText: "text-amber-300",
    accentBadge: "border-amber-400/45 bg-amber-500/15 text-amber-200",
    topBarGradient: "from-amber-400 via-orange-500 to-transparent",
    radialAura:
      "radial-gradient(circle at 14% 20%, rgba(245, 158, 11, 0.2), transparent 52%)",
  },
  rose: {
    value: "rose",
    label: "Carmesim",
    swatch: "bg-rose-500",
    hex: "#F43F5E",
    avatarGradient: "from-rose-500 to-red-700",
    avatarBorder: "border-rose-400/70",
    accentText: "text-rose-300",
    accentBadge: "border-rose-400/45 bg-rose-500/15 text-rose-200",
    topBarGradient: "from-rose-500 via-[#8B5CF6] to-transparent",
    radialAura:
      "radial-gradient(circle at 14% 20%, rgba(244, 63, 94, 0.22), transparent 52%)",
  },
};

export const PROFILE_THEME_LIST: ProfileThemeSpec[] = [
  PROFILE_THEMES.violet,
  PROFILE_THEMES.indigo,
  PROFILE_THEMES.emerald,
  PROFILE_THEMES.fuchsia,
  PROFILE_THEMES.amber,
  PROFILE_THEMES.rose,
];

export function resolveProfileTheme(
  color: AvatarColor | string | null | undefined
): ProfileThemeSpec {
  if (color && color in PROFILE_THEMES) {
    return PROFILE_THEMES[color as AvatarColor];
  }
  return PROFILE_THEMES.violet;
}

export interface BannerStyleOption {
  value: BannerStyle;
  label: string;
  description: string;
}

export const BANNER_STYLE_OPTIONS: BannerStyleOption[] = [
  {
    value: "ambient",
    label: "Ambient Glow",
    description: "Brilho desfocado da capa do jogo ativo",
  },
  {
    value: "cyber-grid",
    label: "Cyber Grid",
    description: "Grade tática neon com aura do tema",
  },
  {
    value: "nebula",
    label: "Nebulosa",
    description: "Camadas cósmicas em contraste profundo",
  },
  {
    value: "scanlines",
    label: "Arcade CRT",
    description: "Linhas de varredura estilo monitor retrô",
  },
  {
    value: "minimal",
    label: "Stealth",
    description: "Fundo escuro limpo com foco no texto",
  },
];

export function resolveBannerStyle(
  style: BannerStyle | string | null | undefined
): BannerStyle {
  if (
    style === "ambient" ||
    style === "cyber-grid" ||
    style === "nebula" ||
    style === "scanlines" ||
    style === "minimal"
  ) {
    return style;
  }
  return "ambient";
}

export const PROFILE_PLATFORMS = CANONICAL_PLATFORMS;

export const GAMER_TITLE_PRESETS = [
  "Caçador de Campanhas",
  "Explorador de RPGs",
  "Modo História",
  "Retro Gamer",
  "Platinador",
  "Jogando no FDS",
] as const;
