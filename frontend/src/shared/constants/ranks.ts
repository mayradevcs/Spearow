import noobBadge from "../../assets/levels/noob.svg";
import casualBadge from "../../assets/levels/casual.svg";
import tryhardBadge from "../../assets/levels/tryhard.svg";
import criaDeLanHouseBadge from "../../assets/levels/cria_lanhouse.svg";
import parteDoSofaBadge from "../../assets/levels/parte_sofa.svg";
import platinadorBadge from "../../assets/levels/platinador.svg";
import antiBacklogBadge from "../../assets/levels/antibacklog.svg";
import chadGamerBadge from "../../assets/levels/chad_gamer.svg";
import viciadoBadge from "../../assets/levels/viciado.svg";
import semFamiliaBadge from "../../assets/levels/sem_familia.svg";
import fearowBadge from "../../assets/levels/fearow.svg";
import type {
  CompletionTier,
  PlayerProgressionSummary,
  ShelfEntryDto,
} from "../api/types";

export interface RankCatalogItem {
  tier: number;
  title: string;
  badgeSrc: string;
  requiredRuns: number;
  requiredRunsLabel: string;
  requiredGenres: number;
  requiredGenresLabel: string;
  requiredPlatforms: number;
  requiredPlatformsLabel: string;
  requiredPlatinums: number;
  requiredPlatinumsLabel: string;
  summary: string;
}

export const RANK_CATALOG: readonly RankCatalogItem[] = [
  {
    tier: 1,
    title: "Noob",
    badgeSrc: noobBadge,
    requiredRuns: 0,
    requiredRunsLabel: "0–4",
    requiredGenres: 0,
    requiredGenresLabel: "—",
    requiredPlatforms: 0,
    requiredPlatformsLabel: "—",
    requiredPlatinums: 0,
    requiredPlatinumsLabel: "—",
    summary: "Acabou de entrar no lobby.",
  },
  {
    tier: 2,
    title: "Casual",
    badgeSrc: casualBadge,
    requiredRuns: 5,
    requiredRunsLabel: "5",
    requiredGenres: 2,
    requiredGenresLabel: "2",
    requiredPlatforms: 1,
    requiredPlatformsLabel: "1",
    requiredPlatinums: 0,
    requiredPlatinumsLabel: "0",
    summary: "Primeiras cinco campanhas fechadas na estante.",
  },
  {
    tier: 3,
    title: "Tryhard",
    badgeSrc: tryhardBadge,
    requiredRuns: 15,
    requiredRunsLabel: "15",
    requiredGenres: 3,
    requiredGenresLabel: "3",
    requiredPlatforms: 1,
    requiredPlatformsLabel: "1",
    requiredPlatinums: 0,
    requiredPlatinumsLabel: "0",
    summary: "Começou a levar a fila de campanhas a sério.",
  },
  {
    tier: 4,
    title: "Cria de Lan House",
    badgeSrc: criaDeLanHouseBadge,
    requiredRuns: 30,
    requiredRunsLabel: "30",
    requiredGenres: 4,
    requiredGenresLabel: "4",
    requiredPlatforms: 2,
    requiredPlatformsLabel: "2",
    requiredPlatinums: 0,
    requiredPlatinumsLabel: "0",
    summary: "Bagagem real de vários gêneros, plataformas e o primeiro 100%.",
  },
  {
    tier: 5,
    title: "Parte do Sofá",
    badgeSrc: parteDoSofaBadge,
    requiredRuns: 50,
    requiredRunsLabel: "50",
    requiredGenres: 5,
    requiredGenresLabel: "5",
    requiredPlatforms: 2,
    requiredPlatformsLabel: "2",
    requiredPlatinums: 1,
    requiredPlatinumsLabel: "1",
    summary: "Já deixou o molde do corpo marcado jogando horas seguidas.",
  },
  {
    tier: 6,
    title: "Platinador",
    badgeSrc: platinadorBadge,
    requiredRuns: 75,
    requiredRunsLabel: "75",
    requiredGenres: 6,
    requiredGenresLabel: "6",
    requiredPlatforms: 3,
    requiredPlatformsLabel: "3",
    requiredPlatinums: 3,
    requiredPlatinumsLabel: "3",
    summary: "Não se contenta em ver só os créditos finais.",
  },
  {
    tier: 7,
    title: "Anti-Backlog",
    badgeSrc: antiBacklogBadge,
    requiredRuns: 105,
    requiredRunsLabel: "105",
    requiredGenres: 7,
    requiredGenresLabel: "7",
    requiredPlatforms: 3,
    requiredPlatformsLabel: "3",
    requiredPlatinums: 6,
    requiredPlatinumsLabel: "6",
    summary: "Zerou tanta coisa na vida que não existe mais fila acumulada.",
  },
  {
    tier: 8,
    title: "Chad Gamer",
    badgeSrc: chadGamerBadge,
    requiredRuns: 140,
    requiredRunsLabel: "140",
    requiredGenres: 8,
    requiredGenresLabel: "8",
    requiredPlatforms: 4,
    requiredPlatformsLabel: "4",
    requiredPlatinums: 10,
    requiredPlatinumsLabel: "10",
    summary: "Repertório de respeito em múltiplas gerações e gêneros.",
  },
  {
    tier: 9,
    title: "Viciado",
    badgeSrc: viciadoBadge,
    requiredRuns: 180,
    requiredRunsLabel: "180",
    requiredGenres: 9,
    requiredGenresLabel: "9",
    requiredPlatforms: 4,
    requiredPlatformsLabel: "4",
    requiredPlatinums: 15,
    requiredPlatinumsLabel: "15",
    summary: "Já perdeu a conta de quantos controles gastou zerando campanha.",
  },
  {
    tier: 10,
    title: "Sem Família",
    badgeSrc: semFamiliaBadge,
    requiredRuns: 230,
    requiredRunsLabel: "230",
    requiredGenres: 10,
    requiredGenresLabel: "10",
    requiredPlatforms: 5,
    requiredPlatformsLabel: "5",
    requiredPlatinums: 22,
    requiredPlatinumsLabel: "22",
    summary:
      "Patamar que assusta qualquer ser humano com vida social fora de casa.",
  },
  {
    tier: 11,
    title: "Fearow",
    badgeSrc: fearowBadge,
    requiredRuns: 300,
    requiredRunsLabel: "300",
    requiredGenres: 12,
    requiredGenresLabel: "12",
    requiredPlatforms: 6,
    requiredPlatformsLabel: "6",
    requiredPlatinums: 30,
    requiredPlatinumsLabel: "30",
    summary: "Evolução máxima do Spearow: o topo absoluto do sistema.",
  },
] as const;

export function resolveRankCatalogItem(tier: number): RankCatalogItem {
  const clamped = Math.max(1, Math.min(RANK_CATALOG.length, Math.round(tier)));
  return RANK_CATALOG[clamped - 1] ?? RANK_CATALOG[0]!;
}

function clamp01(value: number): number {
  if (Number.isNaN(value) || value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function computeRankProgressRatio(
  progression: PlayerProgressionSummary
): number {
  const nextRank = progression.nextRank ?? null;
  if (!nextRank) return 1;

  const currentRank = resolveRankCatalogItem(progression.rankTier);
  const dimensions: Array<{ current: number; base: number; target: number }> = [
    {
      current: progression.totalCompletedRuns,
      base: currentRank.requiredRuns,
      target: nextRank.requiredRuns,
    },
    {
      current: progression.distinctGenres,
      base: currentRank.requiredGenres,
      target: nextRank.requiredGenres,
    },
    {
      current: progression.distinctPlatforms,
      base: currentRank.requiredPlatforms,
      target: nextRank.requiredPlatforms,
    },
    {
      current: progression.totalPlatinums,
      base: currentRank.requiredPlatinums,
      target: nextRank.requiredPlatinums,
    },
  ];

  const ratios: number[] = [];
  for (const dim of dimensions) {
    if (dim.target <= 0) continue;
    if (dim.target > dim.base) {
      ratios.push(clamp01((dim.current - dim.base) / (dim.target - dim.base)));
    } else if (dim.current < dim.target) {
      ratios.push(clamp01(dim.current / dim.target));
    }
  }

  if (ratios.length === 0) return 0;
  const avg = ratios.reduce((acc, value) => acc + value, 0) / ratios.length;
  return clamp01(avg);
}

function roundMinutesToHours(minutes?: number | null): number | null {
  if (!minutes || minutes <= 0) return null;
  return Math.max(1, Math.floor(minutes / 60) + (minutes % 60 > 30 ? 1 : 0));
}

function resolveTierDurationAndMultiplier(
  entry: ShelfEntryDto,
  tier: CompletionTier
): { durationMinutes: number | null; multiplier: number } {
  const main =
    entry.mainStoryMinutes && entry.mainStoryMinutes > 0
      ? entry.mainStoryMinutes
      : null;
  const explorer =
    entry.explorerMinutes && entry.explorerMinutes > 0
      ? entry.explorerMinutes
      : null;
  const completionist =
    entry.completionistMinutes && entry.completionistMinutes > 0
      ? entry.completionistMinutes
      : null;

  if (tier === "Platinum") {
    return {
      durationMinutes: completionist ?? explorer ?? main,
      multiplier: 1.6,
    };
  }
  if (tier === "Explorer") {
    return {
      durationMinutes: explorer ?? main,
      multiplier: 1.3,
    };
  }
  return {
    durationMinutes: main,
    multiplier: 1.0,
  };
}

export function computeProgressionFromShelf(
  shelf: ShelfEntryDto[]
): PlayerProgressionSummary {
  let totalXp = 0;
  let totalCompletedRuns = 0;
  let totalUniqueCompletedGames = 0;
  let totalReplays = 0;
  let totalPlatinums = 0;
  const distinctGenres = new Set<string>();
  const distinctPlatforms = new Set<string>();

  for (const entry of shelf) {
    const rawRuns =
      entry.runs && entry.runs.length > 0
        ? entry.runs
        : entry.status === "finalizados"
          ? [
              {
                id: entry.id,
                platform: entry.playedPlatform ?? entry.platform,
                status: entry.status,
                completionTier:
                  entry.completionTier ??
                  (entry.completion?.completed100Percent
                    ? ("Platinum" as CompletionTier)
                    : ("MainStory" as CompletionTier)),
                completedYear:
                  entry.completionYear ??
                  entry.completion?.completionYear ??
                  null,
                isReplay: false,
              },
            ]
          : [];

    const completedRuns = rawRuns
      .filter((r) => r.status === "finalizados")
      .sort((a, b) => {
        const ya = a.completedYear ?? Number.MAX_SAFE_INTEGER;
        const yb = b.completedYear ?? Number.MAX_SAFE_INTEGER;
        return ya - yb;
      });

    if (completedRuns.length === 0) continue;

    totalUniqueCompletedGames += 1;
    totalCompletedRuns += completedRuns.length;
    totalReplays += completedRuns.length - 1;

    for (const rawGenre of entry.genres ?? []) {
      for (const token of rawGenre.split(",")) {
        const normalized = token.trim();
        if (normalized) distinctGenres.add(normalized.toLowerCase());
      }
    }

    completedRuns.forEach((run, index) => {
      const platform = run.platform?.trim();
      if (platform) distinctPlatforms.add(platform.toLowerCase());
      if (run.completionTier === "Platinum") totalPlatinums += 1;

      const replayMultiplier = index === 0 ? 1.0 : 0.5;
      const { durationMinutes, multiplier } = resolveTierDurationAndMultiplier(
        entry,
        run.completionTier
      );
      const estimatedHours = roundMinutesToHours(durationMinutes);
      const baseXp =
        estimatedHours !== null ? 80 + estimatedHours * 6 : 100;
      totalXp += Math.round(baseXp * multiplier * replayMultiplier);
    });
  }

  let currentRank = RANK_CATALOG[0]!;
  for (let i = RANK_CATALOG.length - 1; i >= 0; i -= 1) {
    const candidate = RANK_CATALOG[i]!;
    if (
      totalCompletedRuns >= candidate.requiredRuns &&
      distinctGenres.size >= candidate.requiredGenres &&
      distinctPlatforms.size >= candidate.requiredPlatforms &&
      totalPlatinums >= candidate.requiredPlatinums
    ) {
      currentRank = candidate;
      break;
    }
  }

  const nextRankDef =
    currentRank.tier < RANK_CATALOG.length
      ? RANK_CATALOG[currentRank.tier]!
      : null;

  return {
    rankTier: currentRank.tier,
    maxRankTier: RANK_CATALOG.length,
    rankTitle: currentRank.title,
    nextRankTitle: nextRankDef?.title ?? null,
    totalXp,
    totalCompletedRuns,
    totalUniqueCompletedGames,
    totalReplays,
    distinctGenres: distinctGenres.size,
    distinctPlatforms: distinctPlatforms.size,
    totalPlatinums,
    nextRank: nextRankDef
      ? {
          requiredRuns: nextRankDef.requiredRuns,
          requiredGenres: nextRankDef.requiredGenres,
          requiredPlatforms: nextRankDef.requiredPlatforms,
          requiredPlatinums: nextRankDef.requiredPlatinums,
        }
      : null,
  };
}
