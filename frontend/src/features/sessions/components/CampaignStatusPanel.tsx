import { useState } from "react";
import { Check } from "lucide-react";
import type { ShelfEntryDto, ShelfStatusSlug } from "../../../shared/api/types";
import {
  formatUnreleasedTag,
  isStatusDisabledForUnreleased,
  COMPLETED_CHANGE_WARNING,
  SHELF_STATUS_ITEMS,
} from "../../../shared/constants/shelfStatus";
import { getErrorMessage } from "../lib/campaignDrawerHelpers";

export interface CampaignStatusPanelProps {
  entry: ShelfEntryDto;
  onChangeStatus: (
    entry: ShelfEntryDto,
    nextStatus: ShelfStatusSlug
  ) => Promise<void> | void;
  onClose: () => void;
}

export function CampaignStatusPanel({
  entry,
  onChangeStatus,
  onClose,
}: CampaignStatusPanelProps) {
  const [isChanging, setIsChanging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<ShelfStatusSlug | null>(null);
  const isCompleted = entry.status === "finalizados";

  return (
    <section
      data-testid="drawer-status-panel"
      aria-label="Alterar estado de jogo"
      className="shrink-0 space-y-3 border-b border-white/[0.08] bg-[#111622] px-5 py-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-hud-mono text-[0.625rem] font-semibold uppercase tracking-wider text-[#38BDF8]">
          ALTERAR ESTADO DE JOGO
        </span>
        <button
          type="button"
          onClick={onClose}
          className="font-hud-mono text-[0.625rem] uppercase text-zinc-400 hover:text-zinc-200"
        >
          Fechar
        </button>
      </div>

      {entry.isUnreleased && (
        <p className="font-hud-mono rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1.5 text-[0.6875rem] text-amber-200">
          {formatUnreleasedTag(entry.releaseYear, entry.firstReleaseDate)} — apenas Quero Jogar disponível até o lançamento.
        </p>
      )}

      {isCompleted && (
        <p className="rounded-lg border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-2.5 py-1.5 text-[0.6875rem] leading-relaxed text-[#E9D5FF]">
          Alterar o estado muda a run atual. Para rejogar mantendo este zerado no
          histórico, use <strong>Rejogar</strong>.
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="font-hud-mono rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[0.6875rem] text-rose-200"
        >
          {error}
        </p>
      )}

      {confirming && (
        <p
          role="alert"
          className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 text-[0.6875rem] leading-relaxed text-amber-100"
        >
          {COMPLETED_CHANGE_WARNING} Toque de novo para confirmar.
        </p>
      )}

      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {SHELF_STATUS_ITEMS.map((item) => {
          const Icon = item.icon;
          const isCurrent = item.slug === entry.status;
          const isUnreleasedDisabled = isStatusDisabledForUnreleased(
            item.slug,
            entry.isUnreleased
          );
          const description = isUnreleasedDisabled
            ? "Disponível após o lançamento"
            : isCurrent && item.slug === "finalizados"
              ? "Editar ano e plataforma"
              : item.description;

          return (
            <button
              key={item.slug}
              type="button"
              disabled={
                isChanging ||
                isUnreleasedDisabled ||
                (isCurrent &&
                  item.slug !== "finalizados" &&
                  item.slug !== "pausados")
              }
              onClick={async () => {
                if (isCompleted && item.slug !== "finalizados" && confirming !== item.slug) {
                  setConfirming(item.slug);
                  return;
                }
                setConfirming(null);
                setError(null);
                setIsChanging(true);
                try {
                  await onChangeStatus(entry, item.slug);
                  onClose();
                } catch (err) {
                  setError(
                    getErrorMessage(
                      err,
                      "Não foi possível alterar o estado do jogo."
                    )
                  );
                } finally {
                  setIsChanging(false);
                }
              }}
              className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                isCurrent
                  ? item.activeOptionClass
                  : "border-white/10 bg-[#161C2B] text-zinc-200 hover:border-white/25 hover:text-white"
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${item.iconWrapClass}`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold leading-tight">
                  {item.label}
                </span>
                <span className="block truncate text-[0.625rem] text-zinc-400">
                  {description}
                </span>
              </span>
              {isCurrent && (
                <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-white" />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
