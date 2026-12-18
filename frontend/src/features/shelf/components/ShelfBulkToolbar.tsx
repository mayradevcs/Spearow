import { Trash2 } from "lucide-react";
import type { ShelfStatusSlug } from "../../../shared/api/types";

export interface ShelfBulkToolbarProps {
  visible: boolean;
  selectedCount: number;
  allSelected: boolean;
  bulkTargetStatus: ShelfStatusSlug;
  confirmingBulkRemove: boolean;
  isApplyingBulk: boolean;
  bulkFeedback: string | null;
  canRemove: boolean;
  onSelectAll: () => void;
  onChangeTargetStatus: (status: ShelfStatusSlug) => void;
  onApplyStatus: () => void;
  onRequestRemove: () => void;
  onCancelRemove: () => void;
  onConfirmRemove: () => void;
}

export function ShelfBulkToolbar({
  visible,
  selectedCount,
  allSelected,
  bulkTargetStatus,
  confirmingBulkRemove,
  isApplyingBulk,
  bulkFeedback,
  canRemove,
  onSelectAll,
  onChangeTargetStatus,
  onApplyStatus,
  onRequestRemove,
  onCancelRemove,
  onConfirmRemove,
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
              className="font-hud-mono rounded-md border border-white/10 bg-[#161C2B] px-2.5 py-1 text-[10px] uppercase tracking-wider text-zinc-300 hover:border-[#38BDF8]/50 hover:text-white"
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
              className="font-hud-mono rounded-md border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-[11px] text-zinc-100 focus:border-[#38BDF8] focus:outline-none"
            >
              <option value="jogando-agora">Jogando Agora</option>
              <option value="pausados">Pausado</option>
              <option value="quero-jogar">Quero Jogar</option>
              <option value="finalizados">Zerado</option>
            </select>

            <button
              type="button"
              disabled={selectedCount === 0 || isApplyingBulk}
              onClick={onApplyStatus}
              className="font-hud-mono rounded-md border border-[#38BDF8]/55 bg-[#38BDF8]/20 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#38BDF8]/30 disabled:opacity-45"
            >
              Aplicar status
            </button>

            {canRemove &&
              (confirmingBulkRemove ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isApplyingBulk}
                    onClick={onConfirmRemove}
                    className="font-hud-mono rounded-md border border-rose-500/70 bg-rose-600/80 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-600 disabled:opacity-50"
                  >
                    Confirmar remoção ({selectedCount})
                  </button>
                  <button
                    type="button"
                    disabled={isApplyingBulk}
                    onClick={onCancelRemove}
                    className="font-hud-mono rounded-md border border-white/10 bg-[#161C2B] px-2.5 py-1.5 text-[11px] text-zinc-300 hover:text-white"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={selectedCount === 0 || isApplyingBulk}
                  onClick={onRequestRemove}
                  className="font-hud-mono inline-flex items-center gap-1 rounded-md border border-rose-500/45 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-45"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Remover</span>
                </button>
              ))}
          </div>
        </div>
      )}
    </>
  );
}
