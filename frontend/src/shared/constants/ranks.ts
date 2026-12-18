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
    summary: "Bagagem real de vários gêneros, plataformas e muitas campanhas.",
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
