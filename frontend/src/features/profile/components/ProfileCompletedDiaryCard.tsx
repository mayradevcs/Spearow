import { DiaryListRow } from "./DiaryListRow";
import { SectionTitle } from "./SectionTitle";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import {
  buildDiaryYearGroups,
  buildPreviewDiaryGroups,
  countDiaryRunsThatFit,
} from "../lib/completedDiary";
import { CompletedDiaryModal } from "./CompletedDiaryModal";

export interface ProfileCompletedDiaryCardProps {
  shelf: ShelfEntryDto[];
  isLoading?: boolean;
  onAddCompleted?: () => void;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
}

export function ProfileCompletedDiaryCard({
  shelf,
  isLoading = false,
  onAddCompleted,
  onOpenCampaignDrawer,
}: ProfileCompletedDiaryCardProps) {
  const [diaryModalOpen, setDiaryModalOpen] = useState(false);
  const diaryGroups = useMemo(
    () => buildDiaryYearGroups(shelf),
    [shelf]
  );
  const totalDiaryRuns = useMemo(
    () => diaryGroups.reduce((sum, g) => sum + g.totalInYear, 0),
    [diaryGroups]
  );

  const listRef = useRef<HTMLDivElement>(null);
  const [previewLimit, setPreviewLimit] = useState(9);
  const previewDiaryGroups = useMemo(
    () => buildPreviewDiaryGroups(diaryGroups, previewLimit),
    [diaryGroups, previewLimit]
  );

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    const height = (selector: string) =>
      list.querySelector<HTMLElement>(selector)?.getBoundingClientRect().height ?? 0;
    const update = () => {
      const teto = parseFloat(getComputedStyle(list).maxHeight);
      const fit = countDiaryRunsThatFit(
        diaryGroups,
        (Number.isNaN(teto) ? list.clientHeight : teto) - height("[data-diary-open]") - 16,
        height("[data-diary-preview-row]"),
        height("[data-diary-preview-group-heading]")
      );
      if (fit > 0) setPreviewLimit(fit);
    };
    const observer = new ResizeObserver(update);
    observer.observe(list);
    update();
    return () => observer.disconnect();
  }, [diaryGroups, isLoading]);

  const cortada = previewLimit < totalDiaryRuns;

  return (
    <>
      <section
        data-testid="bento-recent-completed"
        className="flex h-full min-h-0 flex-col gap-4 lg:absolute lg:inset-0"
      >
        <div className="flex min-h-0 flex-1 flex-col gap-4">
          <SectionTitle titulo="Diário de Campanhas" total={totalDiaryRuns} para="/estante?status=zerado" />

          {isLoading ? (
            <div role="status" aria-label="Carregando diário" className="space-y-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-sm bg-white/[0.04]" />
              ))}
            </div>
          ) : diaryGroups.length === 0 ? (
            <div className="space-y-3">
              <p className="text-sm font-medium text-[#F8FAFC]">Zerou algum jogo?</p>
              <p className="text-xs leading-relaxed text-slate-400">
                Ele aparece aqui, ano a ano. Vale também o que você zerou há muito tempo.
              </p>
              {onAddCompleted && (
                <button
                  type="button"
                  onClick={onAddCompleted}
                  className="font-hud-mono text-xs text-[#C4B5FD] transition-colors hover:text-[#D8B4FE]"
                >
                  Registrar um zerado →
                </button>
              )}
            </div>
          ) : (
            <div
              ref={listRef}
              data-testid="diary-preview-list"
              className={`max-h-[520px] overflow-hidden **:data-diary-preview-row:border-b **:data-diary-preview-row:border-white/[0.07] lg:max-h-none lg:min-h-0 lg:flex-1 ${cortada ? "flex flex-col justify-between *:shrink-0" : ""}`}
            >
              {previewDiaryGroups.map((group) => (
                <div key={group.key} data-testid={`diary-year-group-${group.key}`} className={cortada ? "contents" : undefined}>
                  <div data-diary-preview-group-heading="true" className="font-hud-mono flex h-8 items-center gap-2 border-b border-white/[0.14] text-[0.6875rem] text-slate-400">
                    <span className="text-sm font-medium text-[#F8FAFC]">{group.label}</span>
                    <span>
                      {group.totalInYear} {group.totalInYear === 1 ? "zerado" : "zerados"}
                    </span>
                  </div>
                  {group.items.map((item) => (
                    <DiaryListRow key={`${item.entry.id}-${item.run.id}`} item={item} onSelect={onOpenCampaignDrawer} compact />
                  ))}
                </div>
              ))}
              <div data-diary-open className="mt-4 shrink-0">
                {totalDiaryRuns > 0 && (
                  <button
                    type="button"
                    onClick={() => setDiaryModalOpen(true)}
                    className="font-hud-mono flex w-full items-center justify-between text-xs text-[#C4B5FD] transition-colors hover:text-[#D8B4FE]"
                  >
                    <span>
                      Abrir diário completo ({totalDiaryRuns}{" "}
                      {totalDiaryRuns === 1 ? "zerado" : "zerados"})
                    </span>
                    <span aria-hidden="true">→</span>
                  </button>
                )}
                {totalDiaryRuns > 0 && totalDiaryRuns <= 5 && onAddCompleted && (
                  <div className="mt-8 space-y-2">
                    <p className="text-sm font-medium text-[#F8FAFC]">Zerou outros antes?</p>
                    <p className="text-xs leading-relaxed text-slate-400">
                      Registre também os antigos e monte seu diário ano a ano.
                    </p>
                    <button
                      type="button"
                      onClick={onAddCompleted}
                      className="font-hud-mono text-xs text-[#C4B5FD] transition-colors hover:text-[#D8B4FE]"
                    >
                      Registrar um zerado →
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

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
