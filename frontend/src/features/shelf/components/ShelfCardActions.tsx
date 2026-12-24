import { motion } from "motion/react";
import { Clock, Pencil, Play } from "lucide-react";
import type { ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";
import { ShelfStatusMenu } from "./ShelfStatusMenu";

export function ShelfCardActions({
  entry,
  isCompleted,
  isPaused,
  lastSessionDurationLabel,
  placement,
  onOpenLogSession,
  onPauseGame,
  onEditCompletion,
  onSelectStatus,
  onMenuOpenChange,
  showStatusMenu,
}: {
  entry: ShelfEntryDto;
  isCompleted: boolean;
  isPaused: boolean;
  lastSessionDurationLabel?: string | null;
  placement: "up" | "down";
  onOpenLogSession: (entry: ShelfEntryDto) => void;
  onPauseGame?: (entry: ShelfEntryDto) => void;
  onEditCompletion?: (entry: ShelfEntryDto) => void;
  onSelectStatus: (status: ShelfStatusSlug) => void;
  onMenuOpenChange: (open: boolean) => void;
  showStatusMenu: boolean;
}) {
  return (
    <>
      {isCompleted ? (
        onEditCompletion ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            aria-label="Editar conclusão"
            title="Editar conclusão"
            onClick={() => onEditCompletion(entry)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-3 py-1.5 text-[11px] font-semibold text-zinc-100 transition-colors hover:border-[#8B5CF6]/70 hover:bg-[#8B5CF6]/25"
          >
            <Pencil className="h-3 w-3 shrink-0 text-[#C084FC]" />
            <span>{placement === "down" ? "Editar conclusão" : "Editar"}</span>
          </motion.button>
        ) : placement === "up" ? (
          <span />
        ) : null
      ) : isPaused ? (
        <div className="flex items-center gap-1.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => onOpenLogSession(entry)}
            className="hud-cut-sm inline-flex items-center justify-center gap-1 border border-[#F59E0B]/55 bg-[#F59E0B]/18 px-3 py-1.5 text-[11px] font-semibold text-[#FDE68A] transition-colors hover:border-[#F59E0B]/80 hover:bg-[#F59E0B]/28"
          >
            <Play className="h-3 w-3 shrink-0 fill-current text-[#FBBF24]" />
            <span>Retomar</span>
          </motion.button>
          {onPauseGame && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              aria-label={`Editar checkpoint de ${entry.title}`}
              title="Editar checkpoint de pausa"
              onClick={() => onPauseGame(entry)}
              className="inline-flex shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#161C2B] p-1.5 text-[#FBBF24] transition-colors hover:border-[#F59E0B]/50 hover:bg-[#F59E0B]/15"
            >
              <Pencil className="h-3 w-3" />
            </motion.button>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <motion.button
            type="button"
            whileTap={entry.isUnreleased ? undefined : { scale: 0.97 }}
            aria-label="Registrar sessão"
            title={entry.isUnreleased ? "Jogo ainda não lançado" : undefined}
            disabled={Boolean(entry.isUnreleased)}
            onClick={() => onOpenLogSession(entry)}
            className={
              entry.isUnreleased
                ? "hud-cut-sm inline-flex items-center justify-center gap-1.5 border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-semibold text-zinc-500 cursor-not-allowed"
                : entry.status === "jogando-agora"
                  ? "hud-cut-sm inline-flex items-center justify-center gap-1 border border-[#10B981]/50 bg-[#10B981]/18 px-3 py-1.5 text-[11px] font-semibold text-[#6EE7B7] transition-colors hover:border-[#10B981]/80 hover:bg-[#10B981]/28 disabled:opacity-45 disabled:cursor-not-allowed"
                  : "hud-cut-sm inline-flex items-center justify-center gap-1 border border-[#38BDF8]/45 bg-[#38BDF8]/16 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:border-[#38BDF8]/75 hover:bg-[#38BDF8]/26 disabled:opacity-45 disabled:cursor-not-allowed"
            }
          >
            <Play
              className={`h-3 w-3 shrink-0 fill-current ${
                entry.isUnreleased
                  ? "text-zinc-500"
                  : entry.status === "jogando-agora"
                    ? "text-[#10B981]"
                    : "text-[#38BDF8]"
              }`}
            />
            <span>
              {entry.status === "quero-jogar"
                ? "Iniciar Sessão"
                : placement === "down"
                  ? "Registrar sessão"
                  : "Sessão"}
            </span>
          </motion.button>

          {entry.status === "jogando-agora" && lastSessionDurationLabel && (
            <span className="font-hud-mono inline-flex items-center gap-1 text-[11px] text-zinc-400">
              <Clock className="h-3 w-3 shrink-0 text-zinc-400" aria-hidden="true" />
              <span className="tabular-nums">{lastSessionDurationLabel}</span>
            </span>
          )}
        </div>
      )}

      {showStatusMenu && (
        <ShelfStatusMenu
          status={entry.status}
          isUnreleased={Boolean(entry.isUnreleased)}
          onSelectStatus={onSelectStatus}
          onOpenChange={onMenuOpenChange}
          placement={placement}
          compact
        />
      )}
    </>
  );
}
