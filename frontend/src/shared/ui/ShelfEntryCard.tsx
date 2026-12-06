import { useState } from "react";
import type { ShelfEntryDto, ShelfStatusSlug } from "../api/types";
import {
  formatDurationCompact,
  formatHoursDecimal,
  formatRelativeDate,
} from "../utils/formatters";
import { parseSessionMinutes } from "../utils/sessionTimeParser";

export interface ShelfEntryCardProps {
  entry: ShelfEntryDto;
  todayDate: string;
  onRegisterSession: (
    entryId: string,
    payload: { percentageReached: number; minutesPlayed: number | null; note: string | null }
  ) => Promise<void>;
  onCompleteGame: (
    entryId: string,
    payload: {
      completedMainStory: boolean;
      completed100Percent: boolean;
      completionYear: number | null;
    }
  ) => Promise<void>;
  onMoveStatus: (entryId: string, status: Exclude<ShelfStatusSlug, "finalizados">) => Promise<void>;
}

const NON_COMPLETED_STATUSES: { slug: Exclude<ShelfStatusSlug, "finalizados">; label: string }[] = [
  { slug: "jogando-agora", label: "Jogando" },
  { slug: "quero-jogar", label: "Quero Jogar" },
  { slug: "abandonados", label: "Abandonados" },
];

export function ShelfEntryCard({
  entry,
  todayDate,
  onRegisterSession,
  onCompleteGame,
  onMoveStatus,
}: ShelfEntryCardProps) {
  const [activePanel, setActivePanel] = useState<"session" | "complete" | "move" | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const [pct, setPct] = useState(String(entry.percentageReached));
  const [hoursText, setHoursText] = useState("");
  const [noteText, setNoteText] = useState("");

  const [finishedMainStory, setFinishedMainStory] = useState(true);
  const [completed100, setCompleted100] = useState(false);
  const [completionYear, setCompletionYear] = useState("");

  const avgMinutes =
    entry.sessionCount > 0 ? Math.round(entry.totalMinutes / entry.sessionCount) : 0;

  return (
    <article className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col gap-3">
      <div className="flex gap-4">
        <img
          src={entry.coverUrl}
          alt={entry.title}
          className="h-24 w-16 rounded-lg object-cover bg-zinc-800 shrink-0"
        />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-zinc-100 truncate">{entry.title}</h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300">
              {entry.platform}
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">
            {entry.genres.join(", ")} • {entry.releaseYear}
          </p>

          {(entry.status === "jogando-agora" || entry.status === "abandonados") && (
            <div className="mt-2 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-zinc-300">
                <span>Progresso</span>
                <span className="font-semibold text-violet-300">{entry.percentageReached}%</span>
              </div>
              <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-500"
                  style={{ width: `${entry.percentageReached}%` }}
                />
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-400 pt-1">
                <span>{formatHoursDecimal(entry.totalMinutes)} totais</span>
                <span>{entry.sessionCount} sessões</span>
                <span>Média: {formatDurationCompact(avgMinutes)}</span>
                {entry.lastSessionDate && (
                  <span>Última: {formatRelativeDate(entry.lastSessionDate, todayDate)}</span>
                )}
              </div>
              {entry.lastNote && (
                <p className="text-xs text-zinc-300 italic">“{entry.lastNote}”</p>
              )}
            </div>
          )}

          {entry.status === "finalizados" && entry.completion && (
            <div className="mt-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 flex flex-wrap items-center gap-2 text-xs">
              {entry.completion.completedMainStory && (
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-medium">
                  História
                </span>
              )}
              {entry.completion.completed100Percent && (
                <span className="px-2 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-300 font-medium">
                  100%
                </span>
              )}
              {entry.completion.completionYear && (
                <span className="text-zinc-300">Ano: {entry.completion.completionYear}</span>
              )}
              <span className="text-zinc-400 ml-auto">
                {formatHoursDecimal(entry.totalMinutes)} totais
              </span>
            </div>
          )}
        </div>
      </div>

      {entry.status === "quero-jogar" && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => onMoveStatus(entry.id, "jogando-agora")}
            className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
          >
            Começar
          </button>
          <select
            aria-label="Mover status"
            value={entry.status}
            onChange={(e) =>
              onMoveStatus(entry.id, e.target.value as Exclude<ShelfStatusSlug, "finalizados">)
            }
            className="rounded-lg bg-zinc-800 border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-200"
          >
            {NON_COMPLETED_STATUSES.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {(entry.status === "jogando-agora" || entry.status === "abandonados") && (
        <>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => setActivePanel(activePanel === "session" ? null : "session")}
              className="px-3 py-1.5 rounded-lg bg-violet-600/20 text-violet-300 border border-violet-500/30 text-xs font-medium hover:bg-violet-600/30"
            >
              Sessão
            </button>
            <button
              type="button"
              onClick={() => setActivePanel(activePanel === "complete" ? null : "complete")}
              className="px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 text-xs font-medium hover:bg-emerald-600/30"
            >
              Concluir
            </button>
            <button
              type="button"
              onClick={() => setActivePanel(activePanel === "move" ? null : "move")}
              className="px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 border border-zinc-700 text-xs font-medium hover:bg-zinc-700"
            >
              Mover
            </button>
          </div>

          {activePanel === "session" && (
            <form
              className="rounded-lg bg-zinc-950/70 border border-zinc-800 p-3 grid grid-cols-1 sm:grid-cols-3 gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                const parsedPct = Math.max(0, Math.min(100, Number(pct) || 0));
                await onRegisterSession(entry.id, {
                  percentageReached: parsedPct,
                  minutesPlayed: parseSessionMinutes(hoursText),
                  note: noteText.trim() || null,
                });
                setHoursText("");
                setNoteText("");
                setActivePanel(null);
              }}
            >
              <input
                type="number"
                min={0}
                max={100}
                value={pct}
                onChange={(e) => setPct(e.target.value)}
                placeholder="Avanço %"
                className="rounded bg-zinc-900 border border-zinc-700 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={hoursText}
                onChange={(e) => setHoursText(e.target.value)}
                placeholder="Horas hoje (ex: 1,5)"
                className="rounded bg-zinc-900 border border-zinc-700 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Anotação opcional"
                className="rounded bg-zinc-900 border border-zinc-700 px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="sm:col-span-3 rounded bg-violet-600 hover:bg-violet-500 py-1.5 text-xs font-semibold text-white"
              >
                Salvar sessão
              </button>
            </form>
          )}

          {activePanel === "complete" && (
            <form
              className="rounded-lg bg-zinc-950/70 border border-zinc-800 p-3 flex flex-wrap items-center gap-3 text-xs"
              onSubmit={async (e) => {
                e.preventDefault();
                const yr = completionYear.trim() ? Number(completionYear) : null;
                await onCompleteGame(entry.id, {
                  completedMainStory: finishedMainStory,
                  completed100Percent: completed100,
                  completionYear: yr && yr >= 1970 && yr <= 2100 ? yr : null,
                });
                setActivePanel(null);
              }}
            >
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={finishedMainStory}
                  onChange={(e) => setFinishedMainStory(e.target.checked)}
                />
                História
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={completed100}
                  onChange={(e) => setCompleted100(e.target.checked)}
                />
                100%
              </label>
              <input
                type="number"
                min={1970}
                max={2100}
                value={completionYear}
                onChange={(e) => setCompletionYear(e.target.value)}
                placeholder="Ano (opcional)"
                className="w-28 rounded bg-zinc-900 border border-zinc-700 px-2 py-1"
              />
              <button
                type="submit"
                className="ml-auto px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 font-semibold text-white"
              >
                Zerar
              </button>
            </form>
          )}

          {activePanel === "move" && (
            <div className="flex flex-wrap gap-2">
              {NON_COMPLETED_STATUSES.map((s) => (
                <button
                  key={s.slug}
                  type="button"
                  onClick={async () => {
                    await onMoveStatus(entry.id, s.slug);
                    setActivePanel(null);
                  }}
                  className={`px-2.5 py-1 rounded text-xs border ${
                    entry.status === s.slug
                      ? "border-violet-500 bg-violet-500/20 text-violet-200"
                      : "border-zinc-700 bg-zinc-900 text-zinc-300"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {entry.status !== "quero-jogar" && (
        <div>
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="text-xs text-zinc-400 hover:text-zinc-200"
          >
            {entry.status === "finalizados" ? "Diário" : "Histórico"} ({entry.logs.length})
          </button>
          {showHistory && (
            <ul className="mt-2 space-y-1.5 border-t border-zinc-800 pt-2">
              {entry.logs.map((log) => (
                <li key={log.id} className="text-xs text-zinc-300 flex justify-between gap-2">
                  <span>
                    {formatRelativeDate(log.sessionDate, todayDate)} • {log.percentageReached}%
                    {log.note ? ` — ${log.note}` : ""}
                  </span>
                  {log.minutesPlayed ? (
                    <span className="text-zinc-400 shrink-0">
                      {formatDurationCompact(log.minutesPlayed)}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  );
}
