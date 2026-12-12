import { BookmarkCheck, CheckCircle2, ChevronDown, Clock, Play } from "lucide-react";
import type { ShelfEntryDto, ShelfStatusSlug } from "../api/types";
import { formatDurationCompact } from "../lib/formatters";

export interface ShelfEntryCardProps {
  entry: ShelfEntryDto;
  todayDate: string;
  onRegisterSession: (
    entryId: string,
    payload: {
      percentageReached: number;
      minutesPlayed: number | null;
      note: string | null;
    }
  ) => Promise<void>;
  onCompleteGame: (
    entryId: string,
    payload: {
      completedMainStory: boolean;
      completed100Percent: boolean;
      completionYear: number | null;
    }
  ) => Promise<void>;
  onMoveStatus: (
    entryId: string,
    status: Exclude<ShelfStatusSlug, "finalizados">
  ) => Promise<void>;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
}

const NON_COMPLETED_STATUSES: {
  slug: Exclude<ShelfStatusSlug, "finalizados">;
  label: string;
}[] = [
  { slug: "jogando-agora", label: "Jogando Agora" },
  { slug: "quero-jogar", label: "Quero Jogar" },
  { slug: "abandonados", label: "Abandonados" },
];

const STATUS_BADGE: Record<
  ShelfStatusSlug,
  { label: string; className: string; hoverBorder: string; accentBar: string }
> = {
  "jogando-agora": {
    label: "JOGANDO",
    className: "border-[#10B981]/50 bg-[#06070A]/90 text-[#10B981]",
    hoverBorder: "hover:border-[#10B981]/50",
    accentBar: "bg-[#10B981]",
  },
  "quero-jogar": {
    label: "QUERO JOGAR",
    className: "border-[#38BDF8]/50 bg-[#06070A]/90 text-[#38BDF8]",
    hoverBorder: "hover:border-[#38BDF8]/50",
    accentBar: "bg-[#38BDF8]",
  },
  finalizados: {
    label: "ZERADO",
    className: "border-[#8B5CF6]/50 bg-[#06070A]/90 text-[#8B5CF6]",
    hoverBorder: "hover:border-[#8B5CF6]/50",
    accentBar: "bg-[#8B5CF6]",
  },
  abandonados: {
    label: "ABANDONADO",
    className: "border-white/15 bg-[#06070A]/90 text-zinc-400",
    hoverBorder: "hover:border-white/25",
    accentBar: "bg-zinc-500",
  },
};

export function ShelfEntryCard({
  entry,
  onCompleteGame,
  onMoveStatus,
  onOpenLogSession,
}: ShelfEntryCardProps) {
  const badge = STATUS_BADGE[entry.status];
  const checkpoint = entry.lastCheckpointNote ?? entry.lastNote;

  return (
    <article
      data-testid={`profile-shelf-card-${entry.id}`}
      className={`hud-panel group relative flex flex-col overflow-hidden rounded-sm transition-colors ${badge.hoverBorder}`}
    >
      {/* Linha de acento HUD no topo */}
      <div aria-hidden="true" className={`h-0.5 w-full ${badge.accentBar} opacity-75`} />

      {/* Capa Vertical Poster-First aspect-[3/4] (>= 70% do card) */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#06070A]">
        <img
          src={entry.coverUrl}
          alt={entry.title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#06070A] via-[#06070A]/80 to-transparent"
        />

        <span
          className={`font-hud-mono absolute top-2.5 left-2.5 rounded-sm border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-sm ${badge.className}`}
        >
          {badge.label}
        </span>

        {entry.totalMinutes > 0 && (
          <span className="font-hud-mono absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-sm border border-white/15 bg-[#06070A]/90 px-2 py-0.5 text-[10px] font-semibold text-zinc-100 backdrop-blur-sm">
            <Clock className="h-3 w-3 text-[#38BDF8]" />
            {formatDurationCompact(entry.totalMinutes)}
          </span>
        )}

        {/* Título e metadados ancorados sobre o scrim do poster */}
        <div className="absolute inset-x-0 bottom-0 p-3">
          <h3
            title={entry.title}
            className="font-pixel line-clamp-2 text-base font-bold leading-snug text-zinc-100 drop-shadow"
          >
            {entry.title}
          </h3>
          <p className="font-hud-mono mt-0.5 truncate text-[10px] text-zinc-300">
            {entry.platform}
            {entry.releaseYear > 0 ? ` • ${entry.releaseYear}` : ""}
          </p>
        </div>
      </div>

      {/* Rodapé HUD compacto: checkpoint + ações */}
      <div className="flex flex-1 flex-col justify-between gap-2.5 bg-[#0D1017] p-3">
        {checkpoint ? (
          <div className="flex items-start gap-2 rounded-sm border-l-2 border-[#8B5CF6]/75 bg-[#06070A]/80 px-2.5 py-1.5">
            <BookmarkCheck className="mt-0.5 h-3 w-3 shrink-0 text-[#8B5CF6]" />
            <p className="line-clamp-2 text-[11px] leading-snug text-zinc-300">
              “{checkpoint}”
            </p>
          </div>
        ) : (
          <div className="h-0" aria-hidden="true" />
        )}

        <div className="space-y-2">
          {(onOpenLogSession || entry.status === "jogando-agora") && (
            <div className="flex items-center gap-1.5">
              {onOpenLogSession && (
                <button
                  type="button"
                  onClick={() => onOpenLogSession(entry)}
                  className="hud-cut-sm inline-flex flex-1 items-center justify-center gap-1.5 border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#38BDF8]/25"
                >
                  <Play className="h-3 w-3 fill-current text-[#38BDF8]" />
                  <span>Sessão</span>
                </button>
              )}

              {entry.status === "jogando-agora" && (
                <button
                  type="button"
                  title="Marcar como zerado"
                  onClick={() =>
                    void onCompleteGame(entry.id, {
                      completedMainStory: true,
                      completed100Percent: false,
                      completionYear: new Date().getFullYear(),
                    })
                  }
                  className="inline-flex items-center justify-center gap-1 rounded-sm border border-white/[0.1] bg-[#06070A] px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition-colors hover:border-[#10B981]/50 hover:text-[#10B981]"
                >
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Zerar</span>
                </button>
              )}
            </div>
          )}

          {entry.status !== "finalizados" ? (
            <div className="relative">
              <select
                aria-label="Mover status"
                value={entry.status}
                onChange={(e) =>
                  void onMoveStatus(
                    entry.id,
                    e.target.value as Exclude<ShelfStatusSlug, "finalizados">
                  )
                }
                className="font-hud-mono w-full appearance-none rounded-sm border border-white/[0.08] bg-[#06070A]/90 pl-2.5 pr-7 py-1 text-[10px] uppercase tracking-wider text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200 focus:border-[#38BDF8]/50 focus:outline-none"
              >
                {NON_COMPLETED_STATUSES.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-zinc-500"
              />
            </div>
          ) : (
            entry.completion && (
              <div className="font-hud-mono flex flex-wrap items-center gap-1.5 rounded-sm border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-2 py-1 text-[10px] text-[#8B5CF6]">
                {entry.completion.completedMainStory && <span>História</span>}
                {entry.completion.completed100Percent && <span>• Completo</span>}
                {entry.completion.completionYear && (
                  <span className="ml-auto text-zinc-300">
                    {entry.completion.completionYear}
                  </span>
                )}
              </div>
            )
          )}
        </div>
      </div>
    </article>
  );
}
