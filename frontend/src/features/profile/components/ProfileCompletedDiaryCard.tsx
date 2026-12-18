import { useMemo, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, ArrowUpRight, Plus, Trophy } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import {
  buildDiaryYearGroups,
  buildPreviewDiaryGroups,
} from "../lib/completedDiary";
import { CompletedDiaryModal } from "./CompletedDiaryModal";
import { DiaryListRow } from "./DiaryListRow";

export interface ProfileCompletedDiaryCardProps {
  shelf: ShelfEntryDto[];
  onOpenCommandPalette?: () => void;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
}

export function ProfileCompletedDiaryCard({
  shelf,
  onOpenCommandPalette,
  onOpenCampaignDrawer,
}: ProfileCompletedDiaryCardProps) {
  const [diaryModalOpen, setDiaryModalOpen] = useState(false);

  const diaryGroups = useMemo(() => buildDiaryYearGroups(shelf), [shelf]);
  const totalDiaryRuns = useMemo(
    () => diaryGroups.reduce((sum, g) => sum + g.totalInYear, 0),
    [diaryGroups]
  );
  const previewDiaryGroups = useMemo(
    () => buildPreviewDiaryGroups(diaryGroups, 5),
    [diaryGroups]
  );

  return (
    <>
      <section
        data-testid="bento-recent-completed"
        className="flex flex-col justify-between gap-4"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-hud-mono text-xs font-semibold uppercase tracking-wider text-slate-300">
                LINHA DO TEMPO
              </p>
              <h2 className="mt-0.5 flex items-center gap-2 text-lg font-bold text-white">
                <Trophy className="h-4 w-4 text-[#8B5CF6]" />
                <span>Diário de Campanhas ({totalDiaryRuns})</span>
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {onOpenCommandPalette && (
                <button
                  type="button"
                  onClick={onOpenCommandPalette}
                  aria-label="Adicionar jogo zerado"
                  className="font-hud-mono inline-flex items-center justify-center rounded-md p-1 text-[#C4B5FD] transition-colors hover:bg-white/[0.06]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              )}
              <Link
                to="/estante?status=zerado"
                className="font-hud-mono inline-flex items-center gap-1 text-xs text-[#C4B5FD] transition-colors hover:text-white"
              >
                <span>Estante</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>

          {previewDiaryGroups.length === 0 ? (
            <p className="text-xs text-zinc-300">
              Nenhum jogo zerado registrado ainda.
            </p>
          ) : (
            <div className="space-y-3">
              {previewDiaryGroups.map((group) => (
                <div
                  key={group.key}
                  data-testid={`diary-year-group-${group.key}`}
                >
                  <div className="flex items-center gap-2 border-b border-white/[0.06] pb-1.5 font-hud-mono text-[11px] text-zinc-300">
                    <span className="font-semibold tracking-wider text-zinc-200">
                      {group.label}
                    </span>
                    <span className="tabular-nums text-zinc-400">
                      {group.totalInYear}{" "}
                      {group.totalInYear === 1 ? "zerado" : "zerados"}
                    </span>
                  </div>
                  <div>
                    {group.items.map((item) => (
                      <DiaryListRow
                        key={`${item.entry.id}-${item.run.id}`}
                        item={item}
                        onSelect={onOpenCampaignDrawer}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {totalDiaryRuns > 0 && (
          <button
            type="button"
            onClick={() => setDiaryModalOpen(true)}
            className="font-hud-mono inline-flex w-full items-center justify-center gap-1.5 border-t border-white/[0.06] pt-3 text-[11px] font-semibold text-slate-300 transition-colors hover:text-[#D8B4FE]"
          >
            <span>
              Abrir diário completo ({totalDiaryRuns}{" "}
              {totalDiaryRuns === 1 ? "zerado" : "zerados"})
            </span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        )}
      </section>

      <CompletedDiaryModal
        open={diaryModalOpen}
        onOpenChange={setDiaryModalOpen}
        groups={diaryGroups}
        totalRuns={totalDiaryRuns}
        onSelectEntry={(entry) => onOpenCampaignDrawer?.(entry)}
      />
    </>
  );
}
