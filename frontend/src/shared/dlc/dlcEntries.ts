import type { ShelfEntryDto } from "../api/types";
import type { DlcMark } from "./dlcApi";

/** O card próprio de uma DLC ainda não zerada: capa e nome dela, ligado ao jogo base. */
export type ShelfEntryWithDlc = ShelfEntryDto & { dlc?: DlcMark & { baseTitle: string; baseEntryId: string } };

/** DLCs não zeradas marcadas na run mais recente do jogo. */
function openMarks(entry: ShelfEntryDto, marks: DlcMark[]) {
  const runId = entry.runs?.at(-1)?.id;
  return runId ? marks.filter((mark) => mark.runId === runId && mark.status !== "finalizados") : [];
}

export const activeDlc = (entry: ShelfEntryDto, marks: DlcMark[]) =>
  openMarks(entry, marks).find((mark) => mark.status !== "quero-jogar");

export const completedDlcs = (marks: DlcMark[], runId: string) =>
  marks.filter((mark) => mark.runId === runId && mark.status === "finalizados");

export function dlcEntries(shelf: ShelfEntryDto[], marks: DlcMark[]): ShelfEntryWithDlc[] {
  return shelf.flatMap((entry) =>
    openMarks(entry, marks).map((mark) => {
      const run = entry.runs!.at(-1)!;
      return {
        ...entry,
        id: `${entry.id}-dlc-${mark.igdbId}`,
        title: mark.name,
        coverUrl: mark.coverUrl ?? entry.coverUrl,
        releaseYear: mark.releaseYear ?? 0,
        status: mark.status,
        dlc: { ...mark, baseTitle: entry.title, baseEntryId: entry.id },
        platform: run.platform,
        platforms: run.platform ? [run.platform] : [],
        // Só a jogatina em andamento: com as runs zeradas do jogo base, o card entraria em Zerados.
        runs: [{ ...run, status: mark.status, completionTier: "None" as const, completedYear: null }],
        completionYear: null,
        completion: null,
        completionTier: "None" as const,
        mainStoryMinutes: null,
        explorerMinutes: null,
        completionistMinutes: null,
        timeToBeatHastilyMinutes: null,
        timeToBeatNormallyMinutes: null,
        timeToBeatCompletelyMinutes: null,
        totalMinutes: mark.totalMinutes,
        lastCheckpointNote: mark.lastCheckpointNote,
        lastNote: null,
        noteFromSlot: true,
        pauseNoteAt: null,
        lastSessionDate: mark.lastPlayedAt,
        noteSlotNumber: mark.lastSlotNumber,
        noteSlotDate: mark.lastPlayedAt,
      };
    })
  );
}
