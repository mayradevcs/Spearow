import type { ReactNode } from "react";
import { Bookmark, Plus, X } from "lucide-react";
import type { CatalogGameDto } from "../../../shared/api/types";
import { MAX_WANT_TO_PLAY_GAMES } from "../hooks/useOnboardingFlow";

export type OnboardingSlotKey =
  | "favorite"
  | "franchise"
  | "guilty"
  | "playing"
  | "wantToPlay";

export interface SelectedSlotItem {
  title: string;
  coverUrl?: string | null;
}

export function CoverThumb({
  item,
  size = "sm",
}: {
  item: SelectedSlotItem | null;
  size?: "sm" | "md";
}) {
  const widthClass = size === "md" ? "w-14" : "w-10";
  if (item?.coverUrl) {
    return (
      <img
        src={item.coverUrl}
        alt={item.title}
        className={`aspect-[3/4] ${widthClass} shrink-0 rounded-lg border border-white/10 object-cover`}
      />
    );
  }
  return (
    <div
      className={`flex aspect-[3/4] ${widthClass} shrink-0 items-center justify-center rounded-lg border border-dashed border-white/[0.12] bg-[#161C2B] text-zinc-500`}
    >
      <Plus aria-hidden="true" className="h-4 w-4" />
    </div>
  );
}

export function SlotCard({
  slotKey,
  title,
  hint,
  icon,
  selected,
  accent,
  isActive,
  disabled,
  emptyActiveText,
  onActivate,
  onClear,
}: {
  slotKey: OnboardingSlotKey;
  title: string;
  hint: string;
  icon: ReactNode;
  selected: SelectedSlotItem | null;
  accent: "violet" | "cyan";
  isActive: boolean;
  disabled: boolean;
  emptyActiveText: string;
  onActivate: () => void;
  onClear: () => void;
}) {
  const activeBorder =
    accent === "cyan"
      ? "hud-glow-cyan border-[#38BDF8] bg-[#0B0F17] ring-1 ring-[#38BDF8]/40"
      : "hud-glow-violet border-[#8B5CF6] bg-[#0B0F17] ring-1 ring-[#8B5CF6]/40";

  const idleBorder = selected
    ? accent === "cyan"
      ? "border-[#38BDF8]/40 bg-[#0B0F17]"
      : "border-[#8B5CF6]/40 bg-[#0B0F17]"
    : "border-white/[0.08] bg-[#0B0F17]/75 hover:border-white/25";

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-pressed={isActive}
      aria-label={`Selecionar slot ${title}`}
      data-slot={slotKey}
      onClick={() => {
        if (!disabled) onActivate();
      }}
      onKeyDown={(e) => {
        if (!disabled && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onActivate();
        }
      }}
      className={`relative flex min-w-0 cursor-pointer flex-col justify-between gap-3 overflow-hidden rounded-xl border p-3.5 text-left transition-all focus:outline-none ${
        isActive ? activeBorder : idleBorder
      }`}
    >
      {selected?.coverUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-15 blur-xl"
          style={{
            backgroundImage: `url(${selected.coverUrl})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        />
      )}

      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <p className="font-hud-mono inline-flex items-center gap-1.5 text-[0.6875rem] font-medium uppercase tracking-wider text-zinc-200">
            {icon}
            <span className="truncate">{title}</span>
          </p>
          <p className="text-[0.6875rem] leading-snug text-zinc-500">{hint}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {isActive && (
            <span
              className={`font-hud-mono rounded-md px-1.5 py-0.5 text-[0.5625rem] font-semibold uppercase tracking-wider ${
                accent === "cyan"
                  ? "bg-[#38BDF8]/20 text-[#7DD3FC]"
                  : "bg-[#8B5CF6]/25 text-violet-200"
              }`}
            >
              Ativo
            </span>
          )}
          {selected && (
            <button
              type="button"
              disabled={disabled}
              aria-label={`Limpar ${title}`}
              title="Remover seleção"
              onClick={(e) => {
                e.stopPropagation();
                onClear();
              }}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-white/10 bg-[#111622]/90 text-zinc-400 transition-colors hover:border-rose-500/40 hover:text-rose-300 disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="relative z-10 flex min-w-0 items-center gap-2.5">
        <CoverThumb item={selected} />
        <div className="min-w-0 flex-1">
          {selected ? (
            <p className="truncate text-xs font-semibold text-zinc-100">
              {selected.title}
            </p>
          ) : (
            <p className="text-xs text-zinc-500">
              {isActive ? emptyActiveText : "Clique para escolher"}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function WantToPlaySlotCard({
  games,
  isActive,
  disabled,
  onActivate,
  onRemove,
}: {
  games: CatalogGameDto[];
  isActive: boolean;
  disabled: boolean;
  onActivate: () => void;
  onRemove: (game: CatalogGameDto) => void;
}) {
  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-pressed={isActive}
      aria-label="Selecionar slot Quero Jogar"
      data-slot="wantToPlay"
      onClick={() => {
        if (!disabled) onActivate();
      }}
      onKeyDown={(e) => {
        if (!disabled && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onActivate();
        }
      }}
      className={`relative flex min-w-0 cursor-pointer flex-col justify-between gap-3 overflow-hidden rounded-xl border p-3.5 text-left transition-all focus:outline-none ${
        isActive
          ? "border-[#10B981] bg-[#0B0F17] ring-1 ring-[#10B981]/40"
          : games.length > 0
            ? "border-[#10B981]/40 bg-[#0B0F17]"
            : "border-white/[0.08] bg-[#0B0F17]/75 hover:border-white/25"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <p className="font-hud-mono inline-flex items-center gap-1.5 text-[0.6875rem] font-medium uppercase tracking-wider text-zinc-200">
            <Bookmark className="h-3.5 w-3.5 text-[#10B981]" />
            <span>Quero Jogar</span>
          </p>
          <p className="text-[0.6875rem] leading-snug text-zinc-500">
            Até {MAX_WANT_TO_PLAY_GAMES} jogos para sua fila.
          </p>
        </div>
        <span className="font-hud-mono shrink-0 rounded-md border border-white/10 bg-[#111622] px-1.5 py-0.5 text-[0.625rem] tabular-nums text-zinc-300">
          {games.length}/{MAX_WANT_TO_PLAY_GAMES}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {Array.from({ length: MAX_WANT_TO_PLAY_GAMES }, (_, slotIdx) => {
          const item = games[slotIdx] ?? null;
          return (
            <div
              key={`want-slot-${slotIdx}`}
              className="flex min-w-0 items-center gap-2.5 rounded-lg border border-white/[0.08] bg-[#111622]/80 p-2"
            >
              <CoverThumb item={item} />
              <div className="min-w-0 flex-1">
                {item ? (
                  <p className="truncate text-xs font-semibold text-zinc-100">
                    {item.title}
                  </p>
                ) : (
                  <p className="whitespace-nowrap text-xs text-zinc-500">
                    Vaga {slotIdx + 1}
                  </p>
                )}
              </div>
              {item && (
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={`Limpar ${item.title} de Quero Jogar`}
                  title="Remover seleção"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(item);
                  }}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-[#0B0F17] text-zinc-400 transition-colors hover:border-rose-500/40 hover:text-rose-300 disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
