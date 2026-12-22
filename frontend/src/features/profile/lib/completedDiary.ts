import type { CampaignRun, ShelfEntryDto } from "../../../shared/api/types";
import { resolveCompletedRuns } from "../../../shared/lib/campaignRuns";

export interface DiaryRunEntry {
  entry: ShelfEntryDto;
  run: CampaignRun;
  runNumber: number;
  yearKey: string;
  sortTime: number;
}

export interface DiaryYearGroup {
  key: string;
  label: string;
  pillLabel: string;
  totalInYear: number;
  items: DiaryRunEntry[];
}

export function buildDiaryYearGroups(shelf: ShelfEntryDto[]): DiaryYearGroup[] {
  const byYear = new Map<string, DiaryRunEntry[]>();

  for (const entry of shelf) {
    const completedRuns = resolveCompletedRuns(entry);
    completedRuns.forEach((run, runIdx) => {
      const yearKey =
        run.completedYear && run.completedYear > 0
          ? String(run.completedYear)
          : "sem-data";
      const sortTime =
        (run.completedAtUtc ? Date.parse(run.completedAtUtc) : 0) ||
        (run.createdAtUtc ? Date.parse(run.createdAtUtc) : 0) ||
        0;
      const list = byYear.get(yearKey) ?? [];
      list.push({
        entry,
        run,
        runNumber: runIdx + 1,
        yearKey,
        sortTime,
      });
      byYear.set(yearKey, list);
    });
  }

  const sortedKeys = Array.from(byYear.keys()).sort((a, b) => {
    if (a === "sem-data") return 1;
    if (b === "sem-data") return -1;
    return Number(b) - Number(a);
  });

  return sortedKeys.map((key) => {
    const items = [...(byYear.get(key) ?? [])].sort(
      (a, b) => b.sortTime - a.sortTime
    );
    return {
      key,
      label: key === "sem-data" ? "SEM DATA // ARQUIVO" : key,
      pillLabel: key === "sem-data" ? "Sem data" : key,
      totalInYear: items.length,
      items,
    };
  });
}

export function buildPreviewDiaryGroups(
  diaryGroups: DiaryYearGroup[],
  limit = 5
): DiaryYearGroup[] {
  const topItems = diaryGroups.flatMap((g) => g.items).slice(0, limit);
  const grouped = new Map<string, DiaryRunEntry[]>();
  for (const item of topItems) {
    const list = grouped.get(item.yearKey) ?? [];
    list.push(item);
    grouped.set(item.yearKey, list);
  }
  return Array.from(grouped.entries()).map(([key, items]) => {
    const sourceGroup = diaryGroups.find((g) => g.key === key);
    return {
      key,
      label: sourceGroup?.label ?? key,
      pillLabel: sourceGroup?.pillLabel ?? key,
      totalInYear: sourceGroup?.totalInYear ?? items.length,
      items,
    };
  });
}

export function countDiaryRunsThatFit(
  diaryGroups: DiaryYearGroup[],
  availableHeight: number,
  rowHeight: number,
  groupHeaderHeight: number
): number {
  if (availableHeight <= 0 || rowHeight <= 0 || groupHeaderHeight <= 0) {
    return 0;
  }

  const minPartialRowHeight = 16;
  let remainingHeight = availableHeight;
  let visibleCount = 0;

  for (const group of diaryGroups) {
    if (
      group.items.length === 0 ||
      remainingHeight < groupHeaderHeight + minPartialRowHeight
    ) {
      break;
    }

    remainingHeight -= groupHeaderHeight;
    const fullItems = Math.floor(remainingHeight / rowHeight);
    const leftover = remainingHeight - fullItems * rowHeight;
    const extraPartialItem =
      fullItems < group.items.length && leftover >= minPartialRowHeight ? 1 : 0;
    const itemsThatFit = Math.min(
      group.items.length,
      fullItems + extraPartialItem
    );
    visibleCount += itemsThatFit;
    remainingHeight -= itemsThatFit * rowHeight;

    if (itemsThatFit < group.items.length || remainingHeight < minPartialRowHeight) {
      break;
    }
  }

  return visibleCount;
}
