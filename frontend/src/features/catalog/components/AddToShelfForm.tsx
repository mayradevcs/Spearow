import { AlertCircle } from "lucide-react";
import type {
  CompletionTier,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import {
  formatUnreleasedTag,
  isStatusDisabledForUnreleased,
  MAX_CHECKPOINT_LENGTH,
} from "../../../shared/constants/shelfStatus";
import { buildCompletionYearOptions } from "../../../shared/lib/completionOptions";
import { CompletionTierButtons } from "../../../shared/ui/CompletionTierButtons";

interface AddToShelfFormProps {
  releaseYear: number;
  firstReleaseDate?: string | null;
  isUnreleased?: boolean;
  maxYear: number;
  quickPlatformOptions: string[];
  selectedPlatform: string;
  onSelectPlatform: (platform: string) => void;
  selectedStatus: ShelfStatusSlug;
  onSelectStatus: (status: ShelfStatusSlug) => void;
  selectedCompletionYear: string;
  onSelectCompletionYear: (year: string) => void;
  selectedCompletionTier: Exclude<CompletionTier, "None">;
  onSelectCompletionTier: (tier: Exclude<CompletionTier, "None">) => void;
  pauseCheckpoint: string;
  onChangePauseCheckpoint: (note: string) => void;
  isSubmitting: boolean;
  isPlatformInvalid: boolean;
  isYearValid: boolean;
  submitError: string | null;
  onSubmit: (e: React.FormEvent) => Promise<void> | void;
  onCancel: () => void;
}

export function AddToShelfForm({
  releaseYear,
  firstReleaseDate,
  isUnreleased = false,
  maxYear,
  quickPlatformOptions,
  selectedPlatform,
  onSelectPlatform,
  selectedStatus,
  onSelectStatus,
  selectedCompletionYear,
  onSelectCompletionYear,
  selectedCompletionTier,
  onSelectCompletionTier,
  pauseCheckpoint,
  onChangePauseCheckpoint,
  isSubmitting,
  isPlatformInvalid,
  isYearValid,
  submitError,
  onSubmit,
  onCancel,
}: AddToShelfFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="pt-4 border-t border-white/[0.08] space-y-3"
    >
      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>{submitError}</span>
        </div>
      )}

      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
          <div className="space-y-2 min-w-0">
            <span className="font-hud-mono block pl-0.5 text-[10px] uppercase tracking-wider text-zinc-400">
              {selectedStatus === "finalizados"
                ? "PLATAFORMA EM QUE ZEROU"
                : "ONDE VAI JOGAR?"}
            </span>

            <div
              role="radiogroup"
              aria-label="Selecionar plataforma"
              className="flex flex-wrap gap-1.5"
            >
              {quickPlatformOptions.map((platform) => {
                const isPicked =
                  selectedPlatform.trim().toLowerCase() ===
                  platform.trim().toLowerCase();
                return (
                  <button
                    key={platform}
                    type="button"
                    onClick={() => onSelectPlatform(platform)}
                    className={`font-hud-mono inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] transition-colors ${
                      isPicked
                        ? "border-[#38BDF8] bg-[#38BDF8]/20 text-[#38BDF8] font-semibold"
                        : "border-white/10 bg-[#161C2B] text-zinc-300 hover:border-[#38BDF8]/40"
                    }`}
                  >
                    <span>{platform}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="space-y-2 block min-w-0">
            <span className="font-hud-mono block pl-0.5 text-[10px] uppercase tracking-wider text-zinc-400">
              STATUS INICIAL
            </span>
            <select
              aria-label="Status inicial"
              value={selectedStatus}
              onChange={(e) =>
                onSelectStatus(e.target.value as ShelfStatusSlug)
              }
              className="w-full rounded-md bg-[#0B0F17] border border-white/10 px-3 py-2 text-xs text-zinc-100 focus:border-[#38BDF8] focus:outline-none"
            >
              <option value="quero-jogar">Quero Jogar</option>
              <option
                value="jogando-agora"
                disabled={isStatusDisabledForUnreleased("jogando-agora", isUnreleased)}
              >
                Jogando Agora
              </option>
              <option
                value="pausados"
                disabled={isStatusDisabledForUnreleased("pausados", isUnreleased)}
              >
                Pausado
              </option>
              <option
                value="finalizados"
                disabled={isStatusDisabledForUnreleased("finalizados", isUnreleased)}
              >
                Zerado
              </option>
              <option
                value="abandonados"
                disabled={isStatusDisabledForUnreleased("abandonados", isUnreleased)}
              >
                Abandonados
              </option>
            </select>
            {isUnreleased && (
              <span className="font-hud-mono block text-[10px] text-amber-200/90">
                {formatUnreleasedTag(releaseYear, firstReleaseDate)} — apenas Quero Jogar disponível até o lançamento.
              </span>
            )}
          </label>

          {selectedStatus === "finalizados" && (
            <>
              <div className="space-y-2 min-w-0">
                <span className="font-hud-mono block pl-0.5 text-[10px] uppercase tracking-wider text-zinc-400">
                  ESTILO DE CONCLUSÃO
                </span>
                <CompletionTierButtons
                  value={selectedCompletionTier}
                  onChange={onSelectCompletionTier}
                  showDurations={false}
                  size="md"
                />
              </div>

              <label className="space-y-2 block min-w-0">
                <span className="font-hud-mono block pl-0.5 text-[10px] uppercase tracking-wider text-zinc-400">
                  ANO QUE ZEROU
                </span>
                <select
                  aria-label="Ano em que zerou"
                  value={selectedCompletionYear}
                  onChange={(e) => onSelectCompletionYear(e.target.value)}
                  required
                  className="font-hud-mono tabular-nums w-full rounded-md bg-[#0B0F17] border border-white/10 px-3 py-2 text-xs text-zinc-100 focus:border-[#8B5CF6] focus:outline-none"
                >
                  {buildCompletionYearOptions(releaseYear, maxYear).map(
                    (year) => (
                      <option key={year} value={String(year)}>
                        {year}
                      </option>
                    )
                  )}
                </select>
              </label>
            </>
          )}
        </div>

        {selectedStatus === "pausados" && (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label
                htmlFor="dossier-pause-checkpoint"
                className="font-hud-mono block text-[10px] uppercase tracking-wider text-[#FBBF24]"
              >
                Checkpoint de despedida (opcional)
              </label>
              <span className="font-hud-mono text-[10px] tabular-nums text-zinc-400">
                {pauseCheckpoint.length}/{MAX_CHECKPOINT_LENGTH}
              </span>
            </div>
            <input
              id="dossier-pause-checkpoint"
              type="text"
              maxLength={MAX_CHECKPOINT_LENGTH}
              value={pauseCheckpoint}
              onChange={(e) =>
                onChangePauseCheckpoint(
                  e.target.value.slice(0, MAX_CHECKPOINT_LENGTH)
                )
              }
              placeholder="Ex: Parei antes da dungeon de água — falta pegar a chave azul"
              className="w-full rounded-lg border border-[#F59E0B]/35 bg-[#0B0F17] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#F59E0B] focus:outline-none"
            />
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-white/10 bg-[#161C2B] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-[#1b2234] hover:text-white transition-colors"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={
            isSubmitting ||
            isPlatformInvalid ||
            (selectedStatus === "finalizados" && !isYearValid)
          }
          className="hud-cut-sm border border-[#10B981]/60 bg-[#10B981]/20 hover:bg-[#10B981]/30 px-5 py-2 text-xs font-semibold text-[#10B981] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? "Salvando..." : "Salvar Campanha"}
        </button>
      </div>
    </form>
  );
}
