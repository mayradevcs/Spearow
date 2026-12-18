import { Trophy } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { resolveCompletedRuns } from "../../../shared/lib/campaignRuns";

export function CompletedSummaryBanner({
  entries,
}: {
  entries: ShelfEntryDto[];
}) {
  const allCompletedRuns = entries.flatMap((item) => resolveCompletedRuns(item));
  const platforms = new Set(
    allCompletedRuns.map((run) => run.platform.trim().toLowerCase())
  );
  const years = allCompletedRuns
    .map((run) => run.completedYear)
    .filter((y): y is number => typeof y === "number" && y > 0)
    .sort((a, b) => a - b);
  const replays = allCompletedRuns.filter((run) => run.isReplay).length;
  const yearSpan =
    years.length > 1 && years[0] !== years[years.length - 1]
      ? `${years[0]} → ${years[years.length - 1]}`
      : years.length > 0
        ? String(years[years.length - 1])
        : null;

  return (
    <div
      data-testid="shelf-completed-summary"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#8B5CF6]/30 bg-[#111622] px-4 py-3"
    >
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[#C084FC]" />
          <div>
            <p className="font-hud-mono text-[10px] font-semibold uppercase tracking-widest text-[#C084FC]">
              Hall de Zerados
            </p>
            <p className="text-xs text-zinc-400">
              Abra uma campanha para editar ano, estilo ou registrar replay em
              outra plataforma.
            </p>
          </div>
        </div>

        <div className="font-hud-mono flex flex-wrap items-center gap-3 border-l border-white/[0.08] pl-4 text-[11px] tabular-nums text-zinc-300">
          <span>
            <strong className="text-white">{allCompletedRuns.length}</strong>{" "}
            {allCompletedRuns.length === 1 ? "zerado" : "zerados"}
          </span>
          <span className="text-zinc-600">•</span>
          <span>
            <strong className="text-white">{platforms.size}</strong>{" "}
            {platforms.size === 1 ? "plataforma" : "plataformas"}
          </span>
          {replays > 0 && (
            <>
              <span className="text-zinc-600">•</span>
              <span className="text-[#D8B4FE]">
                <strong>{replays}</strong>{" "}
                {replays === 1 ? "replay" : "replays"}
              </span>
            </>
          )}
          {yearSpan && (
            <>
              <span className="text-zinc-600">•</span>
              <span className="text-zinc-400">{yearSpan}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
