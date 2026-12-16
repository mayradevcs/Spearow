import { useState } from "react";
import { BookmarkCheck, Clock, Pencil, Play } from "lucide-react";
import type { ShelfEntryDto, ShelfStatusSlug } from "../api/types";
import {
  filterCanonicalPlatforms,
  normalizeCanonicalPlatform,
} from "../constants/platforms";
import {
  abbreviatePlatform,
  formatDurationCompact,
} from "../lib/formatters";
import { ShelfStatusMenu } from "../../features/shelf/components/ShelfStatusMenu";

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
      platform?: string;
    }
  ) => Promise<void>;
  onMoveStatus: (
    entryId: string,
    status: Exclude<ShelfStatusSlug, "finalizados">
  ) => Promise<void>;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  onRequestComplete?: (entry: ShelfEntryDto) => void;
  onRequestPause?: (entry: ShelfEntryDto) => void;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
}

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
  pausados: {
    label: "PAUSADO",
    className: "border-[#F59E0B]/50 bg-[#06070A]/90 text-[#FBBF24]",
    hoverBorder: "hover:border-[#F59E0B]/50",
    accentBar: "bg-[#F59E0B]",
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
  onRequestComplete,
  onRequestPause,
  onOpenCampaignDrawer,
}: ShelfEntryCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const badge = STATUS_BADGE[entry.status];
  const checkpoint = entry.lastCheckpointNote ?? entry.lastNote;
  const completionYear =
    entry.completionYear ?? entry.completion?.completionYear ?? null;
  const playedPlatform =
    normalizeCanonicalPlatform(entry.playedPlatform) ??
    (entry.playedPlatform?.trim() || null);
  const fallbackPlatforms = filterCanonicalPlatforms(
    entry.platforms?.length
      ? entry.platforms
      : (entry.officialPlatforms ?? []),
    { includeEmulator: false }
  );
  const displayFallbackPlatforms =
    fallbackPlatforms.length > 0
      ? fallbackPlatforms
      : [abbreviatePlatform(entry.platform)];
  const combinedTags = Array.from(
    new Set([...(entry.genres ?? []), ...(entry.themes ?? [])])
  );
  const visibleTags = combinedTags.slice(0, 2);

  const triggerComplete = () => {
    if (onRequestComplete) {
      onRequestComplete(entry);
      return;
    }
    void onCompleteGame(entry.id, {
      completedMainStory: true,
      completed100Percent: false,
      completionYear: new Date().getFullYear(),
      platform: entry.platform,
    });
  };

  return (
    <article
      data-testid={`profile-shelf-card-${entry.id}`}
      className={`hud-panel relative flex h-full flex-col rounded-sm ${
        menuOpen ? "z-30" : "z-0"
      }`}
    >
      {/* Linha de acento HUD no topo */}
      <div aria-hidden="true" className={`h-0.5 w-full ${badge.accentBar} opacity-75`} />

      {/* Capa Vertical Poster-First aspect-[3/4] (>= 70% do card) */}
      <div className="group relative aspect-[3/4] w-full overflow-hidden bg-[#06070A]">
        <button
          type="button"
          onClick={() => onOpenCampaignDrawer?.(entry)}
          aria-label={`Ver save slots de ${entry.title}`}
          className="block h-full w-full cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        >
          <img
            src={entry.coverUrl}
            alt={entry.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </button>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0D1017] via-[#0D1017]/80 to-transparent"
        />

        <span
          className={`font-hud-mono pointer-events-none absolute top-2.5 left-2.5 rounded-sm border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-sm ${badge.className}`}
        >
          {badge.label}
        </span>

        {entry.totalMinutes > 0 && (
          <span className="font-hud-mono pointer-events-none absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-sm border border-white/15 bg-[#06070A]/90 px-2 py-0.5 text-[10px] font-semibold text-zinc-100 backdrop-blur-sm">
            <Clock className="h-3 w-3 text-[#38BDF8]" />
            {formatDurationCompact(entry.totalMinutes)}
          </span>
        )}

        {/* Título e metadados ancorados sobre o scrim do poster */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3">
          <h3
            title={entry.title}
            className="font-pixel line-clamp-2 text-base font-bold leading-snug text-zinc-100 drop-shadow"
          >
            {entry.title}
          </h3>
          {entry.developer && (
            <p className="truncate text-[11px] font-medium text-zinc-300/90 mt-0.5">
              {entry.developer}
            </p>
          )}
        </div>
      </div>

      {/* Rodapé HUD compacto: plataforma, tags, checkpoint + ações unificadas */}
      <div className="flex flex-1 flex-col justify-between gap-2.5 bg-[#0D1017] p-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {playedPlatform ? (
              <span
                data-testid="shelf-entry-played-platform"
                className={`font-hud-mono rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold tracking-wider ${
                  playedPlatform === "Emulador"
                    ? "border-[#8B5CF6]/50 bg-[#8B5CF6]/15 text-[#D8B4FE]"
                    : "border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#BAE6FD]"
                }`}
              >
                [ {playedPlatform.toUpperCase()} ]
              </span>
            ) : (
              displayFallbackPlatforms.map((plat) => (
                <span
                  key={plat}
                  className="font-hud-mono rounded-sm border border-white/[0.1] bg-[#06070A] px-1.5 py-0.5 text-[10px] font-medium text-zinc-200"
                >
                  {abbreviatePlatform(plat)}
                </span>
              ))
            )}
            {entry.releaseYear > 0 && (
              <span className="font-hud-mono rounded-sm border border-white/[0.06] bg-[#06070A] px-1.5 py-0.5 text-[10px] text-zinc-400">
                {entry.releaseYear}
              </span>
            )}
            {visibleTags.map((tag) => (
              <span
                key={tag}
                className="font-hud-mono rounded-sm border border-[#38BDF8]/25 bg-[#38BDF8]/10 px-1.5 py-0.5 text-[10px] text-[#BAE6FD]"
              >
                {tag}
              </span>
            ))}
          </div>
        {checkpoint ? (
          <div
            className={`flex items-start gap-2 border-l-2 pl-2.5 py-0.5 ${
              entry.status === "pausados"
                ? "rounded-r-sm border-[#F59E0B]/80 bg-[#F59E0B]/[0.06] pr-2"
                : "border-[#8B5CF6]/75"
            }`}
          >
            <BookmarkCheck
              className={`mt-0.5 h-3 w-3 shrink-0 ${
                entry.status === "pausados" ? "text-[#FBBF24]" : "text-[#8B5CF6]"
              }`}
            />
            <p
              className={`line-clamp-2 text-[11px] leading-snug ${
                entry.status === "pausados" ? "text-[#FDE68A]" : "text-zinc-300"
              }`}
            >
              “{checkpoint}”
            </p>
          </div>
        ) : (
          <div className="h-0" aria-hidden="true" />
        )}
        </div>

        <div className="space-y-2">
          {entry.status === "finalizados" && (
            <div className="font-hud-mono flex items-center justify-between gap-1.5 rounded-md border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-2.5 py-1 text-[10px] text-[#C084FC]">
              <span className="truncate">
                {completionYear
                  ? `Zerado em ${completionYear}`
                  : "Zerado"}{" "}
                • {playedPlatform ?? entry.platform}
              </span>
              {onRequestComplete && (
                <button
                  type="button"
                  aria-label="Editar ano e plataforma"
                  onClick={() => onRequestComplete(entry)}
                  className="shrink-0 rounded-sm p-0.5 text-zinc-300 transition-colors hover:text-white"
                >
                  <Pencil className="h-3 w-3" />
                </button>
              )}
            </div>
          )}

          <div className="flex items-center gap-1.5">
            {onOpenLogSession && entry.status !== "finalizados" && (
              <button
                type="button"
                onClick={() => onOpenLogSession(entry)}
                className="hud-cut-sm inline-flex flex-1 items-center justify-center gap-1.5 border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-2.5 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-[#38BDF8]/25"
              >
                <Play className="h-3 w-3 fill-current text-[#38BDF8]" />
                <span>Sessão</span>
              </button>
            )}

            <div
              className={
                onOpenLogSession && entry.status !== "finalizados"
                  ? "shrink-0"
                  : "flex-1 flex justify-end"
              }
            >
              <ShelfStatusMenu
                status={entry.status}
                ariaLabel="Mover status"
                placement="up"
                compact
                onOpenChange={setMenuOpen}
                onSelectStatus={(nextStatus) => {
                  if (nextStatus === "finalizados") {
                    triggerComplete();
                    return;
                  }
                  if (nextStatus === "pausados" && onRequestPause) {
                    onRequestPause(entry);
                    return;
                  }
                  void onMoveStatus(
                    entry.id,
                    nextStatus as Exclude<ShelfStatusSlug, "finalizados">
                  );
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
