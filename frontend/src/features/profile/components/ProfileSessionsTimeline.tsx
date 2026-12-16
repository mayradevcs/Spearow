import { useMemo, useState } from "react";
import { BookmarkCheck, Clock } from "lucide-react";
import type { RecentSessionDto, ShelfEntryDto } from "../../../shared/api/types";
import {
  formatDurationCompact,
  formatRelativeDate,
} from "../../../shared/lib/formatters";

export interface ProfileSessionsTimelineProps {
  sessions: RecentSessionDto[];
  shelf: ShelfEntryDto[];
  todayDate: string;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
}

export function ProfileSessionsTimeline({
  sessions,
  shelf,
  todayDate,
  onOpenCampaignDrawer,
}: ProfileSessionsTimelineProps) {
  const [selectedGame, setSelectedGame] = useState<string>("todos");

  const uniqueGames = useMemo(
    () => Array.from(new Set(sessions.map((s) => s.gameTitle))),
    [sessions]
  );

  const visibleSessions = useMemo(
    () =>
      selectedGame === "todos"
        ? sessions
        : sessions.filter((s) => s.gameTitle === selectedGame),
    [sessions, selectedGame]
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-hud-mono text-[11px] uppercase tracking-widest text-[#38BDF8]">
            [ TIMELINE // SESSÕES REGISTRADAS ]
          </p>
          <h2 className="font-pixel mt-0.5 text-xl font-bold text-zinc-100">
            Histórico de Jogatinas
          </h2>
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
              className={`font-hud-mono rounded-sm border px-2.5 py-1 text-[11px] transition-colors ${
                selectedGame === "todos"
                  ? "border-[#38BDF8]/55 bg-[#38BDF8]/15 text-white"
                  : "border-white/[0.08] bg-[#0D1017] text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Todos ({sessions.length})
            </button>
            {uniqueGames.map((title) => {
              const active = selectedGame === title;
              return (
                <button
                  key={title}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedGame(title)}
                  className={`font-hud-mono max-w-[180px] truncate rounded-sm border px-2.5 py-1 text-[11px] transition-colors ${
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

      {visibleSessions.length === 0 ? (
        <div className="hud-panel hud-brackets rounded-sm p-8 text-center">
          <p className="text-sm font-medium text-zinc-200">
            Nenhuma sessão registrada ainda.
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Registre o tempo de uma jogatina para construir sua linha do tempo.
          </p>
        </div>
      ) : (
        <ul
          data-testid="sessions-timeline"
          className="relative space-y-4 pl-8 before:absolute before:left-3 before:top-3 before:bottom-3 before:w-px before:bg-gradient-to-b before:from-[#38BDF8]/50 before:via-[#8B5CF6]/35 before:to-transparent"
        >
          {visibleSessions.map((session) => {
            const matchedEntry =
              shelf.find(
                (s) => s.id === session.shelfEntryId || s.title === session.gameTitle
              ) ?? null;
            const cover = matchedEntry?.coverUrl ?? null;
            return (
              <li key={session.id} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-[25px] top-6 h-2.5 w-2.5 rounded-[2px] border border-[#38BDF8] bg-[#06070A] hud-glow-cyan"
                />

                <article className="hud-panel rounded-sm p-4 flex flex-col sm:flex-row sm:items-start gap-4 transition-colors hover:border-[#38BDF8]/40">
                  {matchedEntry && onOpenCampaignDrawer ? (
                    <button
                      type="button"
                      onClick={() => onOpenCampaignDrawer(matchedEntry)}
                      aria-label={`Ver save slots de ${session.gameTitle}`}
                      className="h-16 w-12 shrink-0 overflow-hidden rounded-sm border border-white/10 bg-[#06070A] transition-colors hover:border-[#38BDF8]/55 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                    >
                      {cover ? (
                        <img
                          src={cover}
                          alt={session.gameTitle}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="font-pixel flex h-full w-full items-center justify-center text-xs text-zinc-400">
                          SP
                        </span>
                      )}
                    </button>
                  ) : cover ? (
                    <img
                      src={cover}
                      alt={session.gameTitle}
                      className="h-16 w-12 shrink-0 rounded-sm border border-white/10 object-cover bg-[#06070A]"
                    />
                  ) : (
                    <div className="font-pixel h-16 w-12 shrink-0 rounded-sm border border-white/10 bg-[#06070A] flex items-center justify-center text-xs text-zinc-400">
                      SP
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-zinc-100">
                          {session.gameTitle}
                        </h3>
                        <p className="font-hud-mono text-[11px] text-zinc-400">
                          {session.platform}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5">
                        {session.minutesPlayed && session.minutesPlayed > 0 && (
                          <span className="font-pixel inline-flex items-center gap-1 rounded-sm border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-2.5 py-0.5 text-xs font-bold text-[#38BDF8]">
                            <Clock className="h-3 w-3" />
                            {formatDurationCompact(session.minutesPlayed)}
                          </span>
                        )}
                        <time className="font-hud-mono text-[11px] text-zinc-400">
                          {formatRelativeDate(session.sessionDate, todayDate)}
                        </time>
                      </div>
                    </div>

                    {session.note && (
                      <div className="flex items-start gap-2 rounded-sm border border-white/[0.08] border-l-2 border-l-[#8B5CF6] bg-[#06070A]/85 px-3 py-2">
                        <BookmarkCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />
                        <p className="text-xs leading-relaxed text-zinc-300">
                          {session.note}
                        </p>
                      </div>
                    )}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
