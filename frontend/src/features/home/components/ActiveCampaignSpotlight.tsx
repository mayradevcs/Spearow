import { useState } from "react";
import { motion } from "motion/react";
import {
  BookmarkCheck,
  CheckCircle2,
  Clock,
  HardDrive,
  Play,
} from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { resolveCampaignPaceTier } from "../../../shared/lib/campaignRuns";
import {
  abbreviatePlatform,
  formatCampaignHours,
  formatDurationCompact,
  formatRelativeDate,
} from "../../../shared/lib/formatters";
import { InlineSessionForm } from "../../../shared/ui/InlineSessionForm";

export interface ActiveCampaignSpotlightProps {
  activeEntry: ShelfEntryDto;
  todayDate: string;
  onRegisterSession: (
    entryId: string,
    payload: {
      percentageReached: number;
      minutesPlayed: number | null;
      note: string | null;
    }
  ) => Promise<void>;
  onOpenLogSession?: (entry: ShelfEntryDto) => void;
  onOpenCampaignDrawer: (entry: ShelfEntryDto) => void;
  onRequestComplete?: (entry: ShelfEntryDto) => void;
}

export function ActiveCampaignSpotlight({
  activeEntry,
  todayDate,
  onRegisterSession,
  onOpenLogSession,
  onOpenCampaignDrawer,
  onRequestComplete,
}: ActiveCampaignSpotlightProps) {
  const [inlineFormOpenId, setInlineFormOpenId] = useState<string | null>(null);

  const paceTier = resolveCampaignPaceTier(activeEntry);
  const estLabel = paceTier ? formatCampaignHours(paceTier.targetMinutes) : null;

  return (
    <motion.article
      key={activeEntry.id}
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="relative z-10 flex flex-col sm:flex-row gap-5 items-start"
    >
      <motion.button
        type="button"
        whileHover={{ y: -3, scale: 1.02 }}
        whileTap={{ scale: 0.99 }}
        onClick={() => onOpenCampaignDrawer(activeEntry)}
        aria-label={`Abrir save slots de ${activeEntry.title}`}
        className="group relative aspect-[3/4] w-40 sm:w-44 shrink-0 overflow-hidden rounded-sm border border-white/15 bg-[#06070A] shadow-2xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
      >
        {activeEntry.coverUrl ? (
          <img
            src={activeEntry.coverUrl}
            alt={activeEntry.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#161C2B] p-3 text-center font-sans text-sm font-medium text-zinc-400">
            {activeEntry.title}
          </div>
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#06070A] via-[#06070A]/65 to-transparent"
        />
        <span className="font-hud-mono absolute top-2 left-2 rounded-sm border border-[#10B981]/45 bg-[#06070A]/90 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#6EE7B7]">
          EM FOCO
        </span>
        <span className="font-hud-mono absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-sm border border-[#10B981]/45 bg-[#06070A]/90 px-2 py-0.5 text-[10px] font-semibold text-[#10B981] tabular-nums">
          <Clock className="h-3 w-3" />
          {activeEntry.totalMinutes > 0
            ? formatDurationCompact(activeEntry.totalMinutes)
            : "Sem sessões"}
        </span>
      </motion.button>

      <div className="min-w-0 flex-1 flex flex-col justify-between gap-4 w-full">
        <div className="space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="font-sans text-2xl sm:text-[28px] font-semibold text-zinc-100 leading-tight">
              {activeEntry.title}
            </h3>
            {activeEntry.lastSessionDate && (
              <span
                title={activeEntry.lastSessionDate}
                className="font-hud-mono shrink-0 rounded-sm border border-white/[0.08] bg-[#06070A]/80 px-2 py-0.5 text-[10px] text-zinc-400"
              >
                Última:{" "}
                <strong className="text-zinc-200">
                  {formatRelativeDate(activeEntry.lastSessionDate, todayDate)}
                </strong>
              </span>
            )}
          </div>

          <div className="font-hud-mono flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="rounded-sm border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2 py-0.5 text-[#7DD3FC]">
              {abbreviatePlatform(activeEntry.platform)}
            </span>
            {activeEntry.genres.slice(0, 2).map((genre) => (
              <span
                key={genre}
                className="rounded-md bg-[#161C2B] px-2 py-0.5 text-zinc-300"
              >
                {genre}
              </span>
            ))}
            {activeEntry.releaseYear > 0 && (
              <span className="rounded-md bg-[#161C2B] px-2 py-0.5 text-zinc-400">
                {activeEntry.releaseYear}
              </span>
            )}
            <span className="rounded-md bg-[#161C2B] px-2 py-0.5 text-zinc-300 tabular-nums">
              {activeEntry.sessionCount}{" "}
              {activeEntry.sessionCount === 1 ? "sessão" : "sessões"}
            </span>
          </div>

          {paceTier && estLabel && (
            <div className="pt-1 space-y-1">
              <div className="flex items-center justify-between font-hud-mono text-[10px] text-zinc-400">
                <span>
                  {paceTier.label} ({estLabel})
                </span>
                <span
                  className={`tabular-nums ${
                    paceTier.isOverMax ? "text-[#FB923C]" : "text-[#6EE7B7]"
                  }`}
                >
                  {formatDurationCompact(activeEntry.totalMinutes)} / {estLabel}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(4, paceTier.paceRatio)}%` }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                  className={`h-full rounded-full ${
                    paceTier.isOverMax
                      ? "bg-gradient-to-r from-[#F59E0B] to-[#FB923C]"
                      : "bg-gradient-to-r from-[#10B981] to-[#38BDF8]"
                  }`}
                />
              </div>
            </div>
          )}
        </div>

        <div className="rounded-lg border-l-2 border-l-[#8B5CF6] bg-[#161C2B] px-3.5 py-2.5">
          <div className="font-hud-mono mb-1 flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <BookmarkCheck className="h-3 w-3 text-[#8B5CF6]" />
              <span>Save Slot · Último checkpoint</span>
            </span>
            <button
              type="button"
              onClick={() => onOpenCampaignDrawer(activeEntry)}
              className="text-[#C4B5FD] hover:text-white transition-colors"
            >
              Ver diário →
            </button>
          </div>
          {(activeEntry.lastCheckpointNote ?? activeEntry.lastNote) ? (
            <p className="line-clamp-2 text-xs sm:text-[13px] leading-relaxed text-zinc-200">
              “{activeEntry.lastCheckpointNote ?? activeEntry.lastNote}”
            </p>
          ) : (
            <p className="text-xs italic text-zinc-500">
              Nenhum checkpoint salvo ainda — registre sua próxima sessão com
              uma nota curta de até 140 caracteres.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              if (onOpenLogSession) {
                onOpenLogSession(activeEntry);
                return;
              }
              setInlineFormOpenId((prev) =>
                prev === activeEntry.id ? null : activeEntry.id
              );
            }}
            className="hud-cut-sm hud-shimmer inline-flex items-center gap-1.5 border border-[#38BDF8]/65 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#38BDF8]/30 hud-glow-cyan"
          >
            <Play className="h-3.5 w-3.5 fill-current text-[#38BDF8]" />
            <span>Registrar sessão</span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onOpenCampaignDrawer(activeEntry)}
            className="inline-flex items-center gap-1.5 rounded-sm border border-white/[0.12] bg-[#06070A]/85 px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-[#8B5CF6]/55 hover:text-white"
          >
            <HardDrive className="h-3.5 w-3.5 text-[#8B5CF6]" />
            <span>Save Slots</span>
          </motion.button>

          {onRequestComplete && (
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onRequestComplete(activeEntry)}
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#10B981]/45 bg-[#10B981]/12 px-3 py-2 text-xs font-semibold text-[#6EE7B7] transition-colors hover:bg-[#10B981]/22 hover:text-white"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
              <span>Zerei!</span>
            </motion.button>
          )}
        </div>

        {!onOpenLogSession && inlineFormOpenId === activeEntry.id && (
          <div className="pt-3 border-t border-white/[0.08]">
            <InlineSessionForm
              defaultPercentage={0}
              onSubmit={(payload) => onRegisterSession(activeEntry.id, payload)}
              onClose={() => setInlineFormOpenId(null)}
            />
          </div>
        )}
      </div>
    </motion.article>
  );
}
