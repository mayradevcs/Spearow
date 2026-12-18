import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Search, Trophy, X } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import type { DiaryYearGroup } from "../lib/completedDiary";
import { DiaryListRow } from "./DiaryListRow";

export interface CompletedDiaryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: DiaryYearGroup[];
  totalRuns: number;
  onSelectEntry: (entry: ShelfEntryDto) => void;
}

export function CompletedDiaryModal({
  open,
  onOpenChange,
  groups,
  totalRuns,
  onSelectEntry,
}: CompletedDiaryModalProps) {
  const [selectedYear, setSelectedYear] = useState<string>("todos");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!open) {
      setSelectedYear("todos");
      setSearchQuery("");
    }
  }, [open]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const baseGroups =
      selectedYear === "todos"
        ? groups
        : groups.filter((g) => g.key === selectedYear);

    if (!q) return baseGroups;

    return baseGroups
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            item.entry.title.toLowerCase().includes(q) ||
            item.run.platform.toLowerCase().includes(q)
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [groups, selectedYear, searchQuery]);

  const displayedCount = useMemo(
    () => filteredGroups.reduce((sum, g) => sum + g.items.length, 0),
    [filteredGroups]
  );

  const activeGroupLabel = useMemo(() => {
    if (selectedYear === "todos") return null;
    return groups.find((g) => g.key === selectedYear)?.pillLabel ?? selectedYear;
  }, [groups, selectedYear]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm" />
        <Dialog.Content
          data-testid="completed-diary-modal"
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[85vh] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-md border border-white/[0.12] bg-[#0D1017] shadow-2xl focus:outline-none"
        >
          <div className="shrink-0 space-y-3 border-b border-white/[0.08] bg-[#06070A]/90 px-5 py-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-hud-mono text-[10px] font-semibold uppercase tracking-widest text-[#8B5CF6]">
                  Diário Completo
                </p>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-2.5">
                  <Dialog.Title className="flex items-center gap-2 text-lg font-bold text-zinc-100">
                    <Trophy className="h-4 w-4 text-[#8B5CF6]" />
                    <span>Diário de Jogos Zerados</span>
                  </Dialog.Title>
                  <span
                    data-testid="diary-modal-counter"
                    className="font-hud-mono text-xs tabular-nums text-zinc-400"
                  >
                    {displayedCount}{" "}
                    {displayedCount === 1 ? "campanha" : "campanhas"}
                    {activeGroupLabel ? ` em ${activeGroupLabel}` : ""}
                  </span>
                </div>
                <Dialog.Description className="sr-only">
                  Histórico completo de jogos zerados agrupados por ano.
                </Dialog.Description>
              </div>

              <Dialog.Close
                aria-label="Fechar diário completo"
                className="rounded-sm border border-white/[0.1] bg-[#0D1017] p-1.5 text-zinc-400 transition-colors hover:border-[#8B5CF6]/50 hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex shrink-0 items-center rounded-sm border border-white/[0.1] bg-[#0D1017] px-2.5 py-1.5 focus-within:border-[#8B5CF6]/60 sm:w-56">
                <Search className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                <input
                  type="search"
                  aria-label="Buscar jogo no diário"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar jogo ou plataforma..."
                  className="ml-2 w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                />
              </div>

              <select
                aria-label="Filtrar diário completo por ano"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="font-hud-mono rounded-sm border border-white/[0.1] bg-[#0D1017] px-2.5 py-1.5 text-xs font-semibold tabular-nums text-zinc-100 focus:border-[#8B5CF6]/60 focus:outline-none sm:w-48"
              >
                <option value="todos">Todos ({totalRuns})</option>
                {groups.map((group) => (
                  <option key={group.key} value={group.key}>
                    {group.pillLabel} ({group.totalInYear})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {filteredGroups.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-400">
                Nenhuma campanha encontrada com este filtro.
              </div>
            ) : (
              <div>
                {filteredGroups.map((group) => (
                  <div
                    key={group.key}
                    data-testid={`diary-modal-group-${group.key}`}
                  >
                    <div className="sticky top-0 z-10 flex items-center justify-between border-y border-white/[0.06] bg-[#131722] px-4 py-1.5 font-hud-mono text-xs text-zinc-400">
                      <span className="font-semibold text-zinc-200">
                        {group.label}
                      </span>
                      <span className="tabular-nums">
                        {group.items.length}{" "}
                        {group.items.length === 1 ? "zerado" : "zerados"}
                      </span>
                    </div>
                    <div>
                      {group.items.map((item) => (
                        <DiaryListRow
                          key={`${item.entry.id}-${item.run.id}`}
                          item={item}
                          onSelect={(entry) => {
                            onOpenChange(false);
                            onSelectEntry(entry);
                          }}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
