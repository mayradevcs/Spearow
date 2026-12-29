import { useMemo, useState } from "react";
import { Award, Check, Gamepad2, Layers, Library, Pencil, Trophy, X } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { useDlcMarks } from "../../../shared/dlc/dlcApi";
import { resolveCompletedRuns } from "../../../shared/lib/campaignRuns";
import { coverSrcSet } from "../../../shared/lib/formatters";
import { SectionTitle } from "./SectionTitle";

const FEATURED_PLATINUMS_STORAGE_KEY = "spearow.featuredPlatinums";
const MAX_FEATURED_PLATINUMS = 3;

export interface ProfileTrophiesCardProps {
  shelf: ShelfEntryDto[];
  isLoading?: boolean;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
}

interface TrophyHighlight {
  entry: ShelfEntryDto;
  isPlatinum: boolean;
  year: number | null;
  platform: string;
}

function readFeaturedPlatinumIds(): string[] {
  try {
    const raw = window.localStorage.getItem(FEATURED_PLATINUMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string").slice(0, MAX_FEATURED_PLATINUMS)
      : [];
  } catch {
    return [];
  }
}

export function ProfileTrophiesCard({
  shelf,
  isLoading = false,
  onOpenCampaignDrawer,
}: ProfileTrophiesCardProps) {
  const dlcMarks = useDlcMarks();
  const [featuredIds, setFeaturedIds] = useState<string[]>(readFeaturedPlatinumIds);
  const [selectorOpen, setSelectorOpen] = useState(false);

  const dlcsPlayedCount = useMemo(
    () =>
      new Set(
        dlcMarks
          .filter((mark) => mark.status !== "quero-jogar")
          .map((mark) => mark.igdbId)
      ).size,
    [dlcMarks]
  );

  const { platinumsCount, completedCount, platinumItems, highlights } = useMemo(() => {
    let platinums = 0;
    let completed = 0;
    const platinumsList: TrophyHighlight[] = [];
    const completedList: TrophyHighlight[] = [];

    for (const entry of shelf) {
      const runs = resolveCompletedRuns(entry);
      if (runs.length === 0) continue;

      completed += runs.length;
      const platinumRun = runs.find((run) => run.completionTier === "Platinum");
      const latestRun = runs[0];

      if (platinumRun) {
        platinums += 1;
        platinumsList.push({
          entry,
          isPlatinum: true,
          year: platinumRun.completedYear ?? null,
          platform: platinumRun.platform || entry.platform,
        });
      } else if (latestRun) {
        completedList.push({
          entry,
          isPlatinum: false,
          year: latestRun.completedYear ?? null,
          platform: latestRun.platform || entry.platform,
        });
      }
    }

    const sortByYearDesc = (a: TrophyHighlight, b: TrophyHighlight) =>
      (b.year ?? 0) - (a.year ?? 0);

    platinumsList.sort(sortByYearDesc);
    completedList.sort(sortByYearDesc);

    const selectedPlatinums = featuredIds
      .map((id) => platinumsList.find((item) => item.entry.gameId === id))
      .filter((item): item is TrophyHighlight => Boolean(item));

    const remainingPlatinums = platinumsList.filter(
      (item) => !selectedPlatinums.some((sel) => sel.entry.gameId === item.entry.gameId)
    );

    const orderedHighlights =
      selectedPlatinums.length > 0
        ? [...selectedPlatinums, ...remainingPlatinums, ...completedList].slice(0, MAX_FEATURED_PLATINUMS)
        : [...platinumsList, ...completedList].slice(0, MAX_FEATURED_PLATINUMS);

    return {
      platinumsCount: platinums,
      completedCount: completed,
      platinumItems: platinumsList,
      highlights: orderedHighlights,
    };
  }, [shelf, featuredIds]);

  const toggleFeaturedId = (gameId: string) => {
    setFeaturedIds((prev) => {
      const next = prev.includes(gameId)
        ? prev.filter((id) => id !== gameId)
        : prev.length < MAX_FEATURED_PLATINUMS
          ? [...prev, gameId]
          : [...prev.slice(1), gameId];
      try {
        window.localStorage.setItem(FEATURED_PLATINUMS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignora erro de storage indisponível.
      }
      return next;
    });
  };

  return (
    <section data-testid="bento-trophies" className="flex min-w-0 flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <SectionTitle titulo="Troféus" />
        {platinumItems.length > 1 && (
          <button
            type="button"
            onClick={() => setSelectorOpen(true)}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-hud-mono text-[0.6875rem] text-slate-400 transition-colors hover:text-[#FDE68A]"
          >
            <Pencil className="h-3 w-3" />
            <span>Destaques</span>
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3 animate-pulse">
          <div className="grid grid-cols-2 gap-3">
            <div className="h-11 rounded bg-white/[0.05]" />
            <div className="h-11 rounded bg-white/[0.05]" />
            <div className="h-11 rounded bg-white/[0.05]" />
            <div className="h-11 rounded bg-white/[0.05]" />
          </div>
          <div className="h-10 rounded bg-white/[0.04]" />
          <div className="h-10 rounded bg-white/[0.04]" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <div className="flex items-center gap-2.5">
              <Trophy className="h-4 w-4 shrink-0 text-[#FBBF24]" />
              <div className="min-w-0">
                <p className="font-hud-mono text-lg font-bold leading-none tabular-nums text-[#FDE68A]">
                  {platinumsCount}
                </p>
                <p className="mt-1 truncate text-[0.6875rem] text-slate-400">
                  {platinumsCount === 1 ? "Platinado (100%)" : "Platinados (100%)"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Award className="h-4 w-4 shrink-0 text-[#7DD3FC]" />
              <div className="min-w-0">
                <p className="font-hud-mono text-lg font-bold leading-none tabular-nums text-[#F8FAFC]">
                  {completedCount}
                </p>
                <p className="mt-1 truncate text-[0.6875rem] text-slate-400">
                  {completedCount === 1 ? "Zerado" : "Zerados"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Library className="h-4 w-4 shrink-0 text-emerald-400" />
              <div className="min-w-0">
                <p className="font-hud-mono text-lg font-bold leading-none tabular-nums text-[#F8FAFC]">
                  {shelf.length}
                </p>
                <p className="mt-1 truncate text-[0.6875rem] text-slate-400">
                  {shelf.length === 1 ? "Cadastrado" : "Cadastrados"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Layers className="h-4 w-4 shrink-0 text-[#C4B5FD]" />
              <div className="min-w-0">
                <p className="font-hud-mono text-lg font-bold leading-none tabular-nums text-[#F8FAFC]">
                  {dlcsPlayedCount}
                </p>
                <p className="mt-1 truncate text-[0.6875rem] text-slate-400">
                  {dlcsPlayedCount === 1 ? "DLC jogada" : "DLCs jogadas"}
                </p>
              </div>
            </div>
          </div>

          {highlights.length > 0 ? (
            <ul className="divide-y divide-white/[0.07]">
              {highlights.map(({ entry, isPlatinum, year, platform }) => {
                const meta = [platform, year ? `${year}` : null]
                  .filter(Boolean)
                  .join(" · ");
                const rowContent = (
                  <>
                    {entry.coverUrl ? (
                      <img
                        src={entry.coverUrl}
                        srcSet={coverSrcSet(entry.coverUrl)}
                        alt={entry.title}
                        className="h-[42px] w-[28px] shrink-0 rounded bg-[#111622] object-cover"
                      />
                    ) : (
                      <div className="flex h-[42px] w-[28px] shrink-0 items-center justify-center rounded bg-white/[0.04] text-slate-500">
                        <Gamepad2 className="h-3.5 w-3.5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-zinc-100">
                        {entry.title}
                      </p>
                      {meta && (
                        <p className="truncate font-hud-mono text-[0.6875rem] text-slate-400">
                          {meta}
                        </p>
                      )}
                    </div>
                    {isPlatinum && (
                      <span className="font-hud-mono shrink-0 rounded-sm bg-[#FBBF24]/15 px-1.5 py-0.5 text-[0.625rem] font-semibold text-[#FDE68A]">
                        100%
                      </span>
                    )}
                  </>
                );

                return (
                  <li key={entry.id}>
                    {onOpenCampaignDrawer ? (
                      <button
                        type="button"
                        onClick={() => onOpenCampaignDrawer(entry)}
                        className="flex w-full cursor-pointer items-center gap-3 py-2 text-left transition-[filter] hover:brightness-125"
                      >
                        {rowContent}
                      </button>
                    ) : (
                      <div className="flex items-center gap-3 py-2">
                        {rowContent}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm leading-relaxed text-slate-400">
              Zere sua primeira campanha para conquistar troféus no perfil.
            </p>
          )}
        </>
      )}

      {selectorOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Escolher platinados em destaque"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-white/[0.1] bg-[#0B0F17] p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#F8FAFC]">
                  Platinados em destaque
                </h3>
                <p className="text-xs text-slate-400">
                  Escolha até {MAX_FEATURED_PLATINUMS} jogos 100% para exibir no perfil.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectorOpen(false)}
                aria-label="Fechar"
                className="rounded-md p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ul className="mt-4 max-h-72 divide-y divide-white/[0.07] overflow-y-auto">
              {platinumItems.map(({ entry, year, platform }) => {
                const selected = featuredIds.includes(entry.gameId);
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => toggleFeaturedId(entry.gameId)}
                      className="flex w-full cursor-pointer items-center gap-3 py-2.5 text-left transition-colors hover:bg-white/[0.03]"
                    >
                      {entry.coverUrl ? (
                        <img
                          src={entry.coverUrl}
                          srcSet={coverSrcSet(entry.coverUrl)}
                          alt={entry.title}
                          className="h-10 w-7 shrink-0 rounded bg-[#111622] object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-7 shrink-0 items-center justify-center rounded bg-white/[0.04] text-slate-500">
                          <Gamepad2 className="h-3.5 w-3.5" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-zinc-100">
                          {entry.title}
                        </p>
                        <p className="truncate font-hud-mono text-[0.6875rem] text-slate-400">
                          {[platform, year ? `${year}` : null].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                          selected
                            ? "border-[#FBBF24] bg-[#FBBF24]/20 text-[#FDE68A]"
                            : "border-white/[0.15] text-transparent"
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectorOpen(false)}
                className="rounded-md bg-[#8B5CF6] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
