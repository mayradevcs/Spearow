import type { ShelfStatusSlug } from "../../../shared/api/types";
import { SHELF_STATUS_LABELS } from "../../../shared/constants/shelfStatus";

const BULK_STATUSES: ShelfStatusSlug[] = ["jogando-agora", "pausados", "quero-jogar", "finalizados"];

export interface ShelfBulkToolbarProps {
  visible: boolean;
  selectedCount: number;
  allSelected: boolean;
  bulkTargetStatus: ShelfStatusSlug;
  isApplyingBulk: boolean;
  bulkFeedback: string | null;
  onSelectAll: () => void;
  onChangeTargetStatus: (status: ShelfStatusSlug) => void;
  onApplyStatus: () => void;
}

export function ShelfBulkToolbar({
  visible,
  selectedCount,
  allSelected,
  bulkTargetStatus,
  isApplyingBulk,
  bulkFeedback,
  onSelectAll,
  onChangeTargetStatus,
  onApplyStatus,
}: ShelfBulkToolbarProps) {
  return (
    <>
      {bulkFeedback && (
        <div
          role="status"
          className="rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-3.5 py-2 text-xs font-medium text-[#10B981]"
        >
          {bulkFeedback}
        </div>
      )}

      {visible && (
        <div
          data-testid="shelf-bulk-toolbar"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#38BDF8]/35 bg-[#111622] p-3"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-hud-mono text-xs font-semibold text-[#38BDF8] tabular-nums">
              {selectedCount}{" "}
              {selectedCount === 1 ? "selecionado" : "selecionados"}
            </span>
            <button
              type="button"
              onClick={onSelectAll}
              className="font-hud-mono rounded-md border border-white/10 bg-[#161C2B] px-2.5 py-1 text-[0.625rem] uppercase tracking-wider text-zinc-300 hover:border-[#38BDF8]/50 hover:text-white"
            >
              {allSelected ? "Limpar seleção" : "Selecionar todos"}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Mover selecionados para"
              value={bulkTargetStatus}
              disabled={isApplyingBulk}
              onChange={(e) =>
                onChangeTargetStatus(e.target.value as ShelfStatusSlug)
              }
              className="font-hud-mono rounded-md border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-[0.6875rem] text-zinc-100 focus:border-[#38BDF8] focus:outline-none"
            >
              {BULK_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {SHELF_STATUS_LABELS[status]}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={selectedCount === 0 || isApplyingBulk}
              onClick={onApplyStatus}
              className="font-hud-mono rounded-md border border-[#38BDF8]/55 bg-[#38BDF8]/20 px-3 py-1.5 text-[0.6875rem] font-semibold text-white hover:bg-[#38BDF8]/30 disabled:opacity-45"
            >
              Aplicar status
            </button>
          </div>
        </div>
      )}
    </>
  );
}
