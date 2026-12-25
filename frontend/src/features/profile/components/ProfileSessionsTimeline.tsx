import { useMemo, useState } from "react";
import type { RecentSessionDto, ShelfEntryDto } from "../../../shared/api/types";
import {
  diffDaysFromReference,
  formatActivityRelativeDate,
  resolveShelfEntry,
} from "../../../shared/lib/activityStats";
import { formatDurationCompact } from "../../../shared/lib/formatters";

export interface ProfileSessionsTimelineProps {
  sessions: RecentSessionDto[];
  shelf: ShelfEntryDto[];
  totalSessions: number;
  todayDate: string;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
  isLoading?: boolean;
  isOwner?: boolean;
}

export function ProfileSessionsTimeline({
  sessions,
  shelf,
  totalSessions,
  todayDate,
  onOpenCampaignDrawer,
  isLoading = false,
  isOwner = true,
}: ProfileSessionsTimelineProps) {
  const [selectedGame, setSelectedGame] = useState<string>("todos");

  const uniqueGames = useMemo(
    () => Array.from(new Set(sessions.map((s) => s.gameTitle))),
    [sessions]
  );

  const visibleSessions = useMemo(
    () =>
      sessions
        .filter((s) => selectedGame === "todos" || s.gameTitle === selectedGame)
        .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate)),
    [sessions, selectedGame]
  );

  const totalMinutes14Days = sessions.reduce((sum, session) => {
    const diff = diffDaysFromReference(session.sessionDate, todayDate);
    return diff >= 0 && diff <= 14
      ? sum + Math.max(0, session.minutesPlayed ?? 0)
      : sum;
  }, 0);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#8B5CF6]/60 pb-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="text-base font-semibold text-white">
            Histórico de Jogatinas
          </h2>
          <span
            data-testid="sessions-two-weeks-metric"
            className="text-xs font-semibold text-[#38BDF8] tabular-nums"
          >
            {totalMinutes14Days > 0
              ? formatDurationCompact(totalMinutes14Days)
              : "0h"}{" "}
            nas últimas 2 semanas
          </span>
        </div>

        {uniqueGames.length > 1 && (
          <div
            role="group"
            aria-label="Filtrar sessões por jogo"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              aria-pressed={selectedGame === "todos"}
              onClick={() => setSelectedGame("todos")}
              className={`rounded-sm border px-2.5 py-1 text-[11px] transition-colors ${
                selectedGame === "todos"
                  ? "border-[#38BDF8]/55 bg-[#38BDF8]/15 text-white"
                  : "border-white/[0.08] bg-[#0D1017] text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Todos os jogos
            </button>
            {uniqueGames.map((title) => {
              const active = selectedGame === title;
              return (
                <button
                  key={title}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedGame(title)}
                  className={`max-w-[180px] truncate rounded-sm border px-2.5 py-1 text-[11px] transition-colors ${
                    active
                      ? "border-[#8B5CF6]/60 bg-[#8B5CF6]/20 text-white"
                      : "border-white/[0.08] bg-[#0D1017] text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {title}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {totalSessions > sessions.length && (
        <p className="text-xs text-zinc-400">
          Mostrando as {sessions.length} sessões mais recentes de {totalSessions}.
        </p>
      )}

      {isLoading ? (
        <p className="py-8 text-center text-sm text-zinc-400">
          Carregando sessões...
        </p>
      ) : visibleSessions.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-sm font-medium text-zinc-200">
            Nenhuma sessão registrada ainda.
          </p>
          {isOwner && (
            <p className="mt-1 text-xs text-zinc-400">
              Registre o tempo de uma jogatina para construir sua linha do tempo.
            </p>
          )}
        </div>
      ) : (
        <div className="relative pl-5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-3 bottom-3 left-[7px] w-px bg-[#8B5CF6]/45"
          />

          <ul data-testid="sessions-timeline" className="space-y-2.5">
            {visibleSessions.map((session, idx) => {
              const matchedEntry = resolveShelfEntry(
                shelf,
                session.shelfEntryId,
                session.gameTitle
              );
              const cover =
                session.gameCoverUrl ?? matchedEntry?.coverUrl ?? null;
              const canOpen = Boolean(matchedEntry && onOpenCampaignDrawer);

              return (
                <li key={session.id} className="relative">
                  <span
                    aria-hidden="true"
                    className={`absolute -left-5 top-1/2 -translate-y-1/2 h-3 w-3 rounded-[2px] border border-[#0B0F17] ${
                      idx === 0 ? "bg-[#38BDF8]" : "bg-[#8B5CF6]"
                    }`}
                  />

                  <button
                    type="button"
                    disabled={!canOpen}
                    onClick={() => {
                      if (matchedEntry && onOpenCampaignDrawer) {
                        onOpenCampaignDrawer(matchedEntry);
                      }
                    }}
                    className={`group flex w-full flex-col gap-3.5 rounded-sm border border-transparent px-3 py-2.5 text-left transition-colors sm:flex-row sm:items-center ${
                      canOpen
                        ? "cursor-pointer hover:border-white/[0.08] hover:bg-[#0E1420]"
                        : "cursor-default"
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3.5">
                      {cover ? (
                        <img
                          src={cover}
                          alt={session.gameTitle}
                          loading="lazy"
                          className="h-16 w-12 shrink-0 rounded-sm border border-white/10 object-cover bg-[#0D1017]"
                        />
                      ) : (
                        <div className="flex h-16 w-12 shrink-0 items-center justify-center rounded-sm bg-[#0E1420] text-xs font-semibold text-zinc-400">
                          SP
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="truncate text-sm font-semibold text-zinc-100 group-hover:text-[#38BDF8] transition-colors">
                          {session.gameTitle}
                        </h3>
                        {session.note ? (
                          <p className="text-xs leading-relaxed text-zinc-300 line-clamp-2 sm:line-clamp-none">
                            “{session.note}”
                          </p>
                        ) : (
                          <p className="text-xs italic text-zinc-400">
                            Sessão registrada sem nota de checkpoint.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                      <span className="rounded-sm border border-white/[0.1] bg-[#0D1017] px-2 py-0.5 text-xs font-semibold text-zinc-200">
                        {session.platform}
                      </span>
                      {(session.minutesPlayed ?? 0) > 0 && (
                        <span className="rounded-sm border border-[#38BDF8]/40 bg-[#38BDF8]/12 px-2 py-0.5 text-xs font-semibold tabular-nums text-[#7DD3FC]">
                          {formatDurationCompact(session.minutesPlayed!)}
                        </span>
                      )}
                      <span className="min-w-[68px] text-right text-[11px] tabular-nums text-zinc-300">
                        {formatActivityRelativeDate(
                          session.sessionDate,
                          todayDate
                        )}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
