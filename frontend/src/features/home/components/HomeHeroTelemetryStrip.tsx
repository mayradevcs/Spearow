import { Link } from "react-router";
import { motion } from "motion/react";
import { Gamepad2, TrendingUp } from "lucide-react";
import type { AnalyticsDto, ShelfEntryDto } from "../../../shared/api/types";
import { resolveTotalMinutes } from "../../../shared/lib/activityStats";
import {
  formatDurationCompact,
  formatHoursDecimal,
} from "../../../shared/lib/formatters";

export interface HomeHeroTelemetryStripProps {
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
}

export function HomeHeroTelemetryStrip({
  shelf,
  analytics,
}: HomeHeroTelemetryStripProps) {
  const playingNowCount = shelf.filter(
    (s) => s.status === "jogando-agora"
  ).length;
  const pausedCount = shelf.filter((s) => s.status === "pausados").length;
  const wantToPlayCount = shelf.filter(
    (s) => s.status === "quero-jogar"
  ).length;
  // Mesma regra da aba Zerados: um replay em andamento não tira o jogo da conta.
  const completedCount = shelf.filter(
    (s) =>
      s.status === "finalizados" ||
      (s.runs?.some((run) => run.status === "finalizados") ?? false)
  ).length;

  const totalMinutes = resolveTotalMinutes(analytics, shelf);
  const avgMinutes =
    analytics.averageMinutesPerSession > 0
      ? analytics.averageMinutesPerSession
      : analytics.totalSessions > 0
        ? Math.round(totalMinutes / analytics.totalSessions)
        : 0;

  const todayMinutes = analytics.todaySummary.totalMinutes;
  const yesterdayMinutes = analytics.yesterdaySummary.totalMinutes;
  const deltaMinutes = todayMinutes - yesterdayMinutes;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <motion.div
        whileHover={{ y: -2 }}
        className="rounded-lg border-l-2 border-l-[#38BDF8] bg-[#161C2B] px-3.5 py-3 transition-colors hover:bg-[#1b2234]"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
            Sessão de hoje
          </h2>
          {todayMinutes > 0 && deltaMinutes >= 0 && yesterdayMinutes > 0 && (
            <span className="font-hud-mono inline-flex items-center gap-0.5 text-[10px] text-[#10B981]">
              <TrendingUp className="h-2.5 w-2.5" />+
              {formatDurationCompact(deltaMinutes)}
            </span>
          )}
        </div>
        <p className="font-hud-mono text-2xl font-bold text-[#38BDF8] mt-1 tabular-nums leading-none">
          {formatHoursDecimal(todayMinutes)}
        </p>
        <p className="truncate text-[11px] text-zinc-400 mt-1.5">
          {analytics.todaySummary.gameTitles.length > 0
            ? analytics.todaySummary.gameTitles.join(", ")
            : "Nenhuma sessão registrada hoje"}
        </p>
      </motion.div>

      <motion.div
        whileHover={{ y: -2 }}
        className="rounded-lg border-l-2 border-l-[#8B5CF6] bg-[#161C2B] px-3.5 py-3 transition-colors hover:bg-[#1b2234]"
      >
        <h2 className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
          Sessão de ontem
        </h2>
        <p className="font-hud-mono text-2xl font-bold text-[#C4B5FD] mt-1 tabular-nums leading-none">
          {formatHoursDecimal(yesterdayMinutes)}
        </p>
        <p className="truncate text-[11px] text-zinc-400 mt-1.5">
          {analytics.yesterdaySummary.gameTitles.length > 0
            ? analytics.yesterdaySummary.gameTitles.join(", ")
            : "Nenhuma sessão registrada ontem"}
        </p>
      </motion.div>

      <motion.div whileHover={{ y: -2 }}>
        <Link
          to="/estante/jogando-agora"
          className="block h-full rounded-lg border-l-2 border-l-[#10B981] bg-[#161C2B] px-3.5 py-3 transition-colors hover:bg-[#1b2234]"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
              Em andamento
            </p>
            <Gamepad2 className="h-3 w-3 text-[#10B981]/80" />
          </div>
          <p className="font-hud-mono text-2xl font-bold text-[#10B981] mt-1 tabular-nums leading-none">
            {playingNowCount}{" "}
            <span className="font-hud-mono text-[11px] font-normal text-zinc-400">
              {playingNowCount === 1 ? "campanha" : "campanhas"}
            </span>
          </p>
          <p className="truncate text-[11px] text-zinc-400 mt-1.5">
            {pausedCount > 0
              ? `${pausedCount} ${pausedCount === 1 ? "pausado" : "pausados"} • `
              : ""}
            {wantToPlayCount} na fila • {completedCount}{" "}
            {completedCount === 1 ? "zerado" : "zerados"}
          </p>
        </Link>
      </motion.div>

      <motion.div
        whileHover={{ y: -2 }}
        className="rounded-lg border-l-2 border-l-white/30 bg-[#161C2B] px-3.5 py-3 transition-colors hover:bg-[#1b2234]"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
            Tempo em sessões
          </p>
          {avgMinutes > 0 && (
            <span className="font-hud-mono text-[10px] text-zinc-400 tabular-nums">
              ~{formatDurationCompact(avgMinutes)}/sessão
            </span>
          )}
        </div>
        <p className="font-hud-mono text-2xl font-bold text-zinc-100 mt-1 tabular-nums leading-none">
          {totalMinutes > 0 ? formatDurationCompact(totalMinutes) : "0m"}
        </p>
        <p className="truncate text-[11px] text-zinc-400 mt-1.5">
          {analytics.totalSessions}{" "}
          {analytics.totalSessions === 1
            ? "sessão registrada"
            : "sessões registradas"}
        </p>
      </motion.div>
    </div>
  );
}
