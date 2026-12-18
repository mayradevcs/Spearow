import { motion } from "motion/react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import {
  abbreviatePlatform,
  formatDurationCompact,
} from "../../../shared/lib/formatters";

export interface ActiveCampaignSwitcherProps {
  playingNow: ShelfEntryDto[];
  activeEntryId: string;
  onSelectId: (id: string) => void;
}

export function ActiveCampaignSwitcher({
  playingNow,
  activeEntryId,
  onSelectId,
}: ActiveCampaignSwitcherProps) {
  const recentCampaigns = playingNow.slice(0, 3);
  if (recentCampaigns.length <= 1) return null;

  return (
    <div className="relative z-10 border-t border-white/[0.08] pt-3.5 space-y-2">
      <div className="flex items-center justify-between font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
        <span>Alternar campanha em foco ({recentCampaigns.length})</span>
        <span className="text-zinc-500">Clique para trocar o palco</span>
      </div>

      <div className="flex flex-wrap gap-2">
        {recentCampaigns.map((entry) => {
          const isSelected = entry.id === activeEntryId;
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => onSelectId(entry.id)}
              className={`relative flex items-center gap-2.5 rounded-sm border px-2.5 py-1.5 text-left transition-colors ${
                isSelected
                  ? "border-[#10B981]/60 text-white"
                  : "border-white/[0.08] bg-[#06070A]/75 text-zinc-400 hover:border-white/25 hover:text-zinc-200"
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="home-active-campaign-pill"
                  transition={{
                    type: "spring",
                    stiffness: 380,
                    damping: 30,
                  }}
                  className="absolute inset-0 -z-0 rounded-sm bg-[#10B981]/15"
                />
              )}
              {entry.coverUrl && (
                <img
                  src={entry.coverUrl}
                  alt=""
                  aria-hidden="true"
                  className="relative z-10 h-8 w-6 shrink-0 rounded-[2px] object-cover border border-white/10"
                />
              )}
              <div className="relative z-10 min-w-0">
                <p className="font-hud-mono max-w-[140px] truncate text-[11px] font-semibold">
                  {entry.title}
                </p>
                <p className="font-hud-mono text-[10px] text-zinc-400 tabular-nums">
                  {abbreviatePlatform(entry.platform)} •{" "}
                  {entry.totalMinutes > 0
                    ? formatDurationCompact(entry.totalMinutes)
                    : "0m"}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
