import { useState } from "react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { formatUnreleasedTag } from "../../../shared/constants/shelfStatus";
import {
  abbreviatePlatformFallback,
  buildRunPlatformOptions,
} from "./shelfCardHelpers";

export function ShelfCardReleaseYear({
  releaseYear,
  firstReleaseDate,
  isUnreleased,
}: {
  releaseYear: number;
  firstReleaseDate?: string | null;
  isUnreleased?: boolean;
}) {
  if (isUnreleased) {
    return (
      <span className="font-hud-mono shrink-0 rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-200 ring-1 ring-amber-400/30">
        {formatUnreleasedTag(releaseYear, firstReleaseDate)}
      </span>
    );
  }

  if (releaseYear <= 0) return null;

  return (
    <span className="font-hud-mono shrink-0 whitespace-nowrap text-[10px] tracking-wider uppercase text-zinc-400">
      ANO DE LANÇAMENTO{" "}
      <span className="tabular-nums text-zinc-300">{releaseYear}</span>
    </span>
  );
}

export function ShelfCardCoverButton({
  entry,
  onOpenCampaignDrawer,
  className,
}: {
  entry: ShelfEntryDto;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
  className: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpenCampaignDrawer?.(entry)}
      aria-label={`Ver save slots de ${entry.title}`}
      className={className}
    >
      {entry.coverUrl ? (
        <img
          src={entry.coverUrl}
          alt={entry.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[#161C2B] text-[9px] text-zinc-500">
          SEM CAPA
        </div>
      )}
    </button>
  );
}

export function ShelfCardPlatformBadge({
  entry,
  playedPlatform,
  displayFallbackPlatforms,
  currentPlatformValue,
  separator = ", ",
  onUpdatePlatform,
}: {
  entry: ShelfEntryDto;
  playedPlatform: string | null;
  displayFallbackPlatforms: string[];
  currentPlatformValue: string;
  separator?: string;
  onUpdatePlatform?: (
    entry: ShelfEntryDto,
    playedPlatform: string
  ) => Promise<void> | void;
}) {
  const [editingPlatform, setEditingPlatform] = useState(false);

  const handlePlatformSelect = async (nextPlatform: string) => {
    setEditingPlatform(false);
    if (!onUpdatePlatform) return;
    await onUpdatePlatform(entry, nextPlatform);
  };

  if (editingPlatform && onUpdatePlatform) {
    const platformOptions = buildRunPlatformOptions(
      entry.officialPlatforms?.length ? entry.officialPlatforms : entry.platforms,
      currentPlatformValue
    );
    return (
      <select
        aria-label={`Onde vai jogar ${entry.title}?`}
        value={currentPlatformValue}
        onChange={(e) => void handlePlatformSelect(e.target.value)}
        onBlur={() => setEditingPlatform(false)}
        autoFocus
        className="font-hud-mono rounded border border-[#38BDF8]/60 bg-[#0B0F17] px-1.5 py-0.5 text-[11px] text-zinc-100 focus:outline-none"
      >
        {platformOptions.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    );
  }

  const label = playedPlatform
    ? playedPlatform
    : displayFallbackPlatforms.map(abbreviatePlatformFallback).join(separator);

  const content = (
    <span
      data-testid={playedPlatform ? "shelf-card-played-platform" : undefined}
      className={
        playedPlatform === "Emulador"
          ? "text-[#D8B4FE]"
          : "text-zinc-300"
      }
    >
      {label}
    </span>
  );

  if (!onUpdatePlatform) return content;

  return (
    <button
      type="button"
      onClick={() => setEditingPlatform(true)}
      title="Alterar plataforma"
      aria-label={`Alterar plataforma de ${entry.title}`}
      className="inline-flex items-center transition-colors hover:text-white focus:outline-none focus-visible:underline"
    >
      {content}
    </button>
  );
}

export function Ps2MemoryCardIcon({
  className = "h-4 w-4 shrink-0 text-[#FBBF24]",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {/* Corpo do Memory Card de PS2 com chanfro superior direito */}
      <path d="M5 3h11l3 3v14a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20V4.5A1.5 1.5 0 0 1 6.5 3Z" />
      {/* Ranhuras de pegada no topo */}
      <path d="M8.5 5.5v2M11 5.5v2M13.5 5.5v2" />
      {/* Área do adesivo central */}
      <rect x="7.5" y="10" width="9" height="6.5" rx="0.75" />
      {/* Pinos/chanfro inferior do conector */}
      <path d="M8.5 19.5v2M12 19.5v2M15.5 19.5v2" />
    </svg>
  );
}

export function ShelfCardCheckpoint({
  checkpoint,
  isPaused,
  isPlaying = false,
  slotLabel,
}: {
  checkpoint: string | null;
  isPaused: boolean;
  isPlaying?: boolean;
  slotLabel?: string | null;
}) {
  if (!checkpoint) return null;

  if (isPaused || isPlaying) {
    const borderClass = isPaused ? "border-l-[#F59E0B]" : "border-l-[#10B981]";
    const iconColorClass = isPaused ? "text-[#FBBF24]" : "text-[#34D399]";

    return (
      <div
        className={`mt-1 flex items-start gap-2 rounded-md border border-white/[0.06] border-l-2 ${borderClass} bg-[#0B0F17]/80 px-2.5 py-2`}
        title={checkpoint}
      >
        <Ps2MemoryCardIcon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColorClass}`} />
        <p className="line-clamp-2 text-xs text-zinc-200">
          {isPlaying && slotLabel && (
            <span className="font-hud-mono mr-1.5 text-[11px] font-medium text-zinc-400">
              {slotLabel} ·
            </span>
          )}
          <span className="italic">“{checkpoint}”</span>
        </p>
      </div>
    );
  }

  return (
    <p
      className="line-clamp-1 text-xs italic text-zinc-400"
      title={checkpoint}
    >
      “{checkpoint}”
    </p>
  );
}
