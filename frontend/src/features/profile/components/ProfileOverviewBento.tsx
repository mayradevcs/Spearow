import { useMemo, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, BookmarkCheck, Clock, Play, Trophy } from "lucide-react";
import type { AnalyticsDto, ShelfEntryDto } from "../../../shared/api/types";
import {
  formatDurationCompact,
  formatRelativeDate,
} from "../../../shared/lib/formatters";
import { parseSessionMinutes } from "../../../shared/lib/sessionTimeParser";

export type ProfileShelfFilter =
  | "todos"
  | "jogando-agora"
  | "quero-jogar"
  | "finalizados";

export interface ProfileOverviewBentoProps {
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  onRegisterSession: (
    entryId: string,
    payload: {
      percentageReached: number;
      minutesPlayed: number | null;
      note: string | null;
    }
  ) => Promise<void>;
  onGoToSessions: () => void;
  onSelectShelfFilter: (filter: ProfileShelfFilter) => void;
}

function buildActivityCells(
  analytics: AnalyticsDto,
  shelf: ShelfEntryDto[]
): { date: string; minutes: number }[] {
  const minutesByDate = new Map<string, number>();

  for (const bar of analytics.sessionRhythm) {
    minutesByDate.set(
      bar.date,
      (minutesByDate.get(bar.date) ?? 0) + bar.totalMinutes
    );
  }
  for (const session of analytics.recentSessions) {
    if (session.minutesPlayed && session.minutesPlayed > 0) {
      const key = session.sessionDate.slice(0, 10);
      minutesByDate.set(
        key,
        Math.max(minutesByDate.get(key) ?? 0, session.minutesPlayed)
      );
    }
  }
  for (const entry of shelf) {
    for (const log of entry.logs) {
      if (log.minutesPlayed && log.minutesPlayed > 0) {
        const key = log.sessionDate.slice(0, 10);
        minutesByDate.set(
          key,
          Math.max(minutesByDate.get(key) ?? 0, log.minutesPlayed)
        );
      }
    }
  }

  const baseIso =
    analytics.todayDate && /^\d{4}-\d{2}-\d{2}$/.test(analytics.todayDate)
      ? analytics.todayDate
      : new Date().toISOString().slice(0, 10);
  const [y, m, d] = baseIso.split("-").map(Number);
  const endUtc = new Date(Date.UTC(y!, m! - 1, d!));

  const cells: { date: string; minutes: number }[] = [];
  for (let offset = 27; offset >= 0; offset -= 1) {
    const dt = new Date(endUtc);
    dt.setUTCDate(dt.getUTCDate() - offset);
    const iso = dt.toISOString().slice(0, 10);
    cells.push({ date: iso, minutes: minutesByDate.get(iso) ?? 0 });
  }
  return cells;
}

function getMatrixCellColor(minutes: number): string {
  if (minutes <= 0) return "bg-white/[0.05] border-white/[0.06]";
  if (minutes < 60) return "bg-[#38BDF8]/35 border-[#38BDF8]/45";
  if (minutes < 120) return "bg-[#8B5CF6]/60 border-[#8B5CF6]/70";
  return "bg-[#10B981]/85 border-[#10B981]";
}

export function ProfileOverviewBento({
  shelf,
  analytics,
  onOpenLogSession,
  onRegisterSession,
  onGoToSessions,
  onSelectShelfFilter,
}: ProfileOverviewBentoProps) {
  const playingNowList = useMemo(
    () => shelf.filter((s) => s.status === "jogando-agora"),
    [shelf]
  );
  const wantToPlayList = useMemo(
    () => shelf.filter((s) => s.status === "quero-jogar"),
    [shelf]
  );
  const completedList = useMemo(
    () => shelf.filter((s) => s.status === "finalizados"),
    [shelf]
  );

  const [selectedActiveId, setSelectedActiveId] = useState<string | null>(null);
  const [inlineFormOpen, setInlineFormOpen] = useState(false);
  const [hoursInput, setHoursInput] = useState("");
  const [noteInput, setNoteInput] = useState("");

  const activeGame =
    playingNowList.find((item) => item.id === selectedActiveId) ??
    playingNowList[0] ??
    null;

  const totalMinutes =
    analytics.totalMinutes > 0
      ? analytics.totalMinutes
      : shelf.reduce((acc, item) => acc + item.totalMinutes, 0);

  const activityCells = useMemo(
    () => buildActivityCells(analytics, shelf),
    [analytics, shelf]
  );

  const recentThree = analytics.recentSessions.slice(0, 3);

  const resolveCover = (shelfEntryId: string, gameTitle: string) =>
    shelf.find((s) => s.id === shelfEntryId || s.title === gameTitle)
      ?.coverUrl ?? null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Card Destaque (7 colunas) — JOGANDO AGORA Poster-First com Ambient Glow */}
      <section
        data-testid="bento-playing-now"
        className="lg:col-span-7 hud-panel hud-brackets relative overflow-hidden rounded-sm p-5 sm:p-6 flex flex-col justify-between gap-4"
      >
        {activeGame?.coverUrl && (
          <>
            <img
              src={activeGame.coverUrl}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover blur-3xl opacity-20 saturate-150"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06070A]/90 via-[#06070A]/80 to-[#06070A]/95"
            />
          </>
        )}

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-none bg-[#10B981]" />
            <span className="font-hud-mono text-[11px] font-semibold uppercase tracking-widest text-[#10B981]">
              JOGANDO AGORA
            </span>
            {playingNowList.length > 0 && (
              <span className="font-hud-mono text-[10px] text-zinc-400">
                // {playingNowList.length}{" "}
                {playingNowList.length === 1 ? "ativa" : "ativas"}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelectShelfFilter("jogando-agora")}
            className="font-hud-mono inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-[#38BDF8] transition-colors"
          >
            <span>Ver estante</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        {activeGame ? (
          <div className="relative z-10 flex flex-col gap-4 flex-1 justify-between">
            <div className="flex flex-col sm:flex-row gap-5 items-start">
              {/* Poster dominante aspect-[3/4] */}
              <div className="relative aspect-[3/4] w-40 sm:w-44 shrink-0 overflow-hidden rounded-sm border border-white/15 bg-[#06070A] shadow-xl">
                <img
                  src={activeGame.coverUrl}
                  alt={activeGame.title}
                  className="h-full w-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#06070A] via-[#06070A]/55 to-transparent"
                />
                {activeGame.totalMinutes > 0 && (
                  <span className="font-hud-mono absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-sm border border-[#10B981]/40 bg-[#06070A]/90 px-2 py-0.5 text-[11px] font-semibold text-[#10B981] backdrop-blur-sm">
                    <Clock className="h-3 w-3" />
                    {formatDurationCompact(activeGame.totalMinutes)}
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1 flex flex-col gap-3.5 w-full">
                <div>
                  <h2 className="font-pixel text-2xl sm:text-[26px] font-bold text-zinc-100 leading-tight">
                    {activeGame.title}
                  </h2>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5 font-hud-mono text-[11px] text-zinc-300">
                    <span className="rounded-sm border border-white/[0.1] bg-[#06070A]/85 px-2 py-0.5 text-[#38BDF8]">
                      {activeGame.platform}
                    </span>
                    {activeGame.genres[0] && (
                      <span className="rounded-sm border border-white/[0.08] bg-[#06070A]/75 px-2 py-0.5 text-zinc-300">
                        {activeGame.genres[0]}
                      </span>
                    )}
                    {activeGame.releaseYear > 0 && (
                      <span className="rounded-sm border border-white/[0.08] bg-[#06070A]/75 px-2 py-0.5 text-zinc-400">
                        {activeGame.releaseYear}
                      </span>
                    )}
                    {activeGame.sessionCount > 0 && (
                      <span className="rounded-sm border border-white/[0.08] bg-[#06070A]/75 px-2 py-0.5 text-zinc-400">
                        {activeGame.sessionCount}{" "}
                        {activeGame.sessionCount === 1 ? "sessão" : "sessões"}
                      </span>
                    )}
                  </div>
                </div>

                {/* Save Slot — Último CheckpointNote */}
                <div className="rounded-sm border border-white/[0.08] border-l-2 border-l-[#8B5CF6] bg-[#06070A]/80 px-3.5 py-2.5">
                  <div className="font-hud-mono mb-1 flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-400">
                    <BookmarkCheck className="h-3 w-3 text-[#8B5CF6]" />
                    <span>Save Slot // Último checkpoint</span>
                  </div>
                  {(activeGame.lastCheckpointNote ?? activeGame.lastNote) ? (
                    <p className="text-xs leading-relaxed text-zinc-200">
                      “{activeGame.lastCheckpointNote ?? activeGame.lastNote}”
                    </p>
                  ) : (
                    <p className="text-xs italic text-zinc-500">
                      Nenhum checkpoint registrado ainda.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenLogSession) {
                        onOpenLogSession(activeGame);
                      } else {
                        setInlineFormOpen((v) => !v);
                      }
                    }}
                    className="hud-cut-sm inline-flex items-center gap-1.5 border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#38BDF8]/30 hud-glow-cyan"
                  >
                    <Play className="h-3.5 w-3.5 fill-current text-[#38BDF8]" />
                    <span>Registrar sessão</span>
                  </button>

                  {activeGame.lastSessionDate && (
                    <span className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      Última:{" "}
                      {formatRelativeDate(
                        activeGame.lastSessionDate,
                        analytics.todayDate
                      )}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Seletor visual quando há mais de 1 campanha ativa */}
            {playingNowList.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.08] pt-3">
                <span className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-500 mr-1">
                  Trocar ativa:
                </span>
                {playingNowList.slice(0, 4).map((item) => {
                  const isSelected = activeGame.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedActiveId(item.id)}
                      className={`inline-flex items-center gap-2 rounded-sm border px-2 py-1 text-left transition-colors ${
                        isSelected
                          ? "border-[#10B981]/60 bg-[#10B981]/15 text-zinc-100"
                          : "border-white/[0.08] bg-[#06070A]/80 text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                      }`}
                    >
                      <img
                        src={item.coverUrl}
                        alt=""
                        aria-hidden="true"
                        className="h-6 w-4 shrink-0 rounded-[2px] object-cover"
                      />
                      <span className="font-hud-mono max-w-[130px] truncate text-[10px]">
                        {item.title.split(":")[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {!onOpenLogSession && inlineFormOpen && (
              <form
                className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-white/[0.08]"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await onRegisterSession(activeGame.id, {
                    percentageReached: 0,
                    minutesPlayed: parseSessionMinutes(hoursInput),
                    note: noteInput.trim().slice(0, 140) || null,
                  });
                  setHoursInput("");
                  setNoteInput("");
                  setInlineFormOpen(false);
                }}
              >
                <input
                  type="text"
                  value={hoursInput}
                  onChange={(e) => setHoursInput(e.target.value)}
                  placeholder="Duração (ex: 1,5)"
                  className="rounded-sm bg-[#06070A] border border-white/[0.08] px-3 py-1.5 text-xs text-zinc-100"
                />
                <input
                  type="text"
                  maxLength={140}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value.slice(0, 140))}
                  placeholder="Checkpoint (140c)"
                  className="sm:col-span-2 rounded-sm bg-[#06070A] border border-white/[0.08] px-3 py-1.5 text-xs text-zinc-100"
                />
                <button
                  type="submit"
                  className="sm:col-span-3 rounded-sm border border-[#38BDF8]/50 bg-[#38BDF8]/20 py-1.5 text-xs font-semibold text-white"
                >
                  Salvar sessão
                </button>
              </form>
            )}
          </div>
        ) : (
          <div className="relative z-10 flex flex-col items-start justify-center gap-3 py-6">
            <p className="text-sm font-medium text-zinc-200">
              Nenhuma campanha ativa em Jogando Agora.
            </p>
            <p className="text-xs text-zinc-400 max-w-md">
              Registre sua primeira sessão em um jogo da fila para promovê-lo
              automaticamente para cá.
            </p>
            <Link
              to="/catalogo"
              className="hud-cut-sm border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-white hover:bg-[#38BDF8]/30"
            >
              Explorar catálogo
            </Link>
          </div>
        )}
      </section>

      {/* Card Telemetria HUD (5 colunas) — Faixa inline compacta + Matriz 28 dias */}
      <section
        data-testid="bento-telemetry"
        className="lg:col-span-5 hud-panel rounded-sm p-5 sm:p-6 flex flex-col justify-between gap-5"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <p className="font-hud-mono text-[11px] font-semibold uppercase tracking-widest text-[#38BDF8]">
              [ TELEMETRIA HUD ]
            </p>
            <span className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-500">
              {analytics.totalSessions}{" "}
              {analytics.totalSessions === 1 ? "sessão" : "sessões"}
            </span>
          </div>

          {/* Barra de telemetria compacta HUD com marcadores de canto */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 bg-[#06070A]/70 border border-white/[0.07] p-3.5 rounded-sm">
            <button
              type="button"
              onClick={() => onSelectShelfFilter("jogando-agora")}
              className="border-l-2 border-[#10B981] pl-3 py-0.5 text-left transition-opacity hover:opacity-85"
            >
              <p className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Jogando
              </p>
              <p className="font-pixel text-2xl font-bold text-[#10B981] tabular-nums leading-tight">
                {playingNowList.length}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onSelectShelfFilter("quero-jogar")}
              className="border-l-2 border-[#38BDF8] pl-3 py-0.5 text-left transition-opacity hover:opacity-85"
            >
              <p className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Quero Jogar
              </p>
              <p className="font-pixel text-2xl font-bold text-[#38BDF8] tabular-nums leading-tight">
                {wantToPlayList.length}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onSelectShelfFilter("finalizados")}
              className="border-l-2 border-[#8B5CF6] pl-3 py-0.5 text-left transition-opacity hover:opacity-85"
            >
              <p className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Zerados
              </p>
              <p className="font-pixel text-2xl font-bold text-[#8B5CF6] tabular-nums leading-tight">
                {completedList.length}
              </p>
            </button>

            <div className="border-l-2 border-white/25 pl-3 py-0.5">
              <p className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Tempo Total
              </p>
              <p className="font-pixel text-2xl font-bold text-zinc-100 tabular-nums leading-tight">
                {totalMinutes > 0 ? formatDurationCompact(totalMinutes) : "0m"}
              </p>
            </div>
          </div>
        </div>

        {/* Mini Matriz Visual de Atividade Recente */}
        <div className="rounded-sm border border-white/[0.08] bg-[#06070A]/80 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
            <span>Atividade // 28 dias</span>
            <div className="flex items-center gap-1">
              <span>MENOS</span>
              <span className="h-2.5 w-2.5 rounded-[1px] border border-white/[0.06] bg-white/[0.05]" />
              <span className="h-2.5 w-2.5 rounded-[1px] border border-[#38BDF8]/45 bg-[#38BDF8]/35" />
              <span className="h-2.5 w-2.5 rounded-[1px] border border-[#8B5CF6]/70 bg-[#8B5CF6]/60" />
              <span className="h-2.5 w-2.5 rounded-[1px] border border-[#10B981] bg-[#10B981]/85" />
              <span>MAIS</span>
            </div>
          </div>

          <div
            data-testid="activity-matrix"
            className="grid grid-cols-7 gap-1.5"
          >
            {activityCells.map((cell) => (
              <div
                key={cell.date}
                title={`${cell.date}: ${
                  cell.minutes > 0 ? formatDurationCompact(cell.minutes) : "0m"
                }`}
                className={`h-4 rounded-[2px] border transition-colors ${getMatrixCellColor(
                  cell.minutes
                )}`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Vitrine Rápida no Perfil: Quero Jogar (6 cols) e Zerados (6 cols) */}
      <div
        data-testid="bento-shelf-highlights"
        className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-5"
      >
        {/* Quero Jogar */}
        <section className="lg:col-span-6 hud-panel rounded-sm p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-hud-mono text-[10px] uppercase tracking-widest text-[#38BDF8]">
                [ FILA // BACKLOG ]
              </p>
              <h2 className="font-pixel text-lg font-bold text-zinc-100">
                Quero Jogar ({wantToPlayList.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onSelectShelfFilter("quero-jogar")}
              className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-white/[0.08] bg-[#06070A] px-2.5 py-1 text-[11px] text-zinc-300 hover:border-[#38BDF8]/50 hover:text-[#38BDF8]"
            >
              <span>Ver todos</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {wantToPlayList.length === 0 ? (
            <p className="text-xs text-zinc-400">
              Nenhum jogo na fila de Quero Jogar ainda.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {wantToPlayList.slice(0, 4).map((entry) => (
                <div
                  key={entry.id}
                  className="group relative rounded-sm border border-white/[0.08] bg-[#06070A] overflow-hidden transition-colors hover:border-[#38BDF8]/45"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#0D1017]">
                    <img
                      src={entry.coverUrl}
                      alt={entry.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#06070A] via-[#06070A]/65 to-transparent"
                    />
                    <p className="absolute inset-x-2 bottom-2 truncate text-[11px] font-semibold text-zinc-100">
                      {entry.title}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Zerados */}
        <section className="lg:col-span-6 hud-panel rounded-sm p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-hud-mono text-[10px] uppercase tracking-widest text-[#8B5CF6]">
                [ HALL // CAMPANHAS CONCLUÍDAS ]
              </p>
              <h2 className="font-pixel flex items-center gap-2 text-lg font-bold text-zinc-100">
                <Trophy className="h-4 w-4 text-[#8B5CF6]" />
                <span>Zerados ({completedList.length})</span>
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onSelectShelfFilter("finalizados")}
              className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-white/[0.08] bg-[#06070A] px-2.5 py-1 text-[11px] text-zinc-300 hover:border-[#8B5CF6]/50 hover:text-[#8B5CF6]"
            >
              <span>Ver todos</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {completedList.length === 0 ? (
            <p className="text-xs text-zinc-400">
              Nenhuma campanha zerada registrada ainda.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {completedList.slice(0, 4).map((entry) => (
                <div
                  key={entry.id}
                  className="group relative rounded-sm border border-white/[0.08] bg-[#06070A] overflow-hidden transition-colors hover:border-[#8B5CF6]/45"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#0D1017]">
                    <img
                      src={entry.coverUrl}
                      alt={entry.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#06070A] via-[#06070A]/70 to-transparent"
                    />
                    {entry.totalMinutes > 0 && (
                      <span className="font-hud-mono absolute top-1.5 right-1.5 rounded-sm bg-[#06070A]/85 border border-[#8B5CF6]/35 px-1.5 py-0.5 text-[10px] font-semibold text-[#8B5CF6]">
                        {formatDurationCompact(entry.totalMinutes)}
                      </span>
                    )}
                    <p className="absolute inset-x-2 bottom-2 truncate text-[11px] font-semibold text-zinc-100">
                      {entry.title}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bloco Inferior (12 colunas) — Últimas Jogatinas */}
      <section
        data-testid="bento-recent-sessions"
        className="lg:col-span-12 hud-panel rounded-sm p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-hud-mono text-[11px] uppercase tracking-widest text-[#8B5CF6]">
              [ ÚLTIMAS JOGATINAS ]
            </p>
            <h2 className="font-pixel mt-0.5 text-lg font-bold text-zinc-100">
              Sessões recentes
            </h2>
          </div>

          <button
            type="button"
            onClick={onGoToSessions}
            className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-white/[0.08] bg-[#06070A] px-3 py-1.5 text-xs text-zinc-300 hover:border-[#38BDF8]/45 hover:text-[#38BDF8] transition-colors"
          >
            <span>Ver timeline completa</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentThree.length === 0 ? (
          <p className="text-xs text-zinc-400">
            Nenhuma jogatina registrada recentemente.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {recentThree.map((session) => {
              const cover = resolveCover(session.shelfEntryId, session.gameTitle);
              return (
                <article
                  key={session.id}
                  className="rounded-sm border border-white/[0.08] bg-[#06070A]/80 p-3.5 flex gap-3 items-start"
                >
                  {cover ? (
                    <img
                      src={cover}
                      alt={session.gameTitle}
                      className="h-16 w-12 shrink-0 rounded-sm border border-white/10 object-cover bg-[#0D1017]"
                    />
                  ) : (
                    <div className="font-pixel h-16 w-12 shrink-0 rounded-sm border border-white/10 bg-[#0D1017] flex items-center justify-center text-xs text-zinc-400">
                      SP
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-sm font-semibold text-zinc-100">
                        {session.gameTitle}
                      </h3>
                      <span className="font-hud-mono shrink-0 text-[10px] text-zinc-400">
                        {formatRelativeDate(
                          session.sessionDate,
                          analytics.todayDate
                        )}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-hud-mono text-[10px] text-zinc-400">
                        {session.platform}
                      </span>
                      {session.minutesPlayed && session.minutesPlayed > 0 && (
                        <span className="font-hud-mono rounded-sm border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#38BDF8]">
                          {formatDurationCompact(session.minutesPlayed)}
                        </span>
                      )}
                    </div>

                    {session.note && (
                      <p className="line-clamp-2 text-xs text-zinc-300">
                        “{session.note}”
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
