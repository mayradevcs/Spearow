import type { FormEvent, ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import type { CompletionTier, ShelfStatusSlug } from "../../../shared/api/types";
import {
  formatUnreleasedTag,
  isStatusDisabledForUnreleased,
  MAX_CHECKPOINT_LENGTH,
  SHELF_STATUS_LABELS,
} from "../../../shared/constants/shelfStatus";
import { buildCompletionYearOptions } from "../../../shared/lib/completionOptions";
import { ChoiceButton, PlatformChoice } from "../../../shared/ui/PlatformChoice";

interface AddToShelfFormProps {
  releaseYear: number;
  firstReleaseDate?: string | null;
  isUnreleased?: boolean;
  maxYear: number;
  quickPlatformOptions: string[];
  selectedPlatform: string;
  onSelectPlatform: (platform: string) => void;
  selectedStatus: ShelfStatusSlug | null;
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
  onSubmit: (e: FormEvent) => Promise<void> | void;
}

const STATUSES = ["quero-jogar", "jogando-agora", "pausados", "finalizados"] as const;
const TIERS = [
  ["MainStory", "História"],
  ["Explorer", "Explorador"],
  ["Platinum", "100%"],
] as const;

/** Uma linha do formulário: o nome na mesma coluna de Gênero e Temas, o controle ao lado. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <span className="linha-nova font-hud-mono text-[11px] uppercase leading-8 tracking-wider text-zinc-400">{label}</span>
      <div className="linha-nova flex min-w-0 flex-wrap gap-1.5">{children}</div>
    </>
  );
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
}: AddToShelfFormProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-3 border-t border-white/[0.12] pt-3">
      {submitError && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>{submitError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-x-3 gap-y-2 sm:grid-cols-[6.5rem_minmax(0,1fr)]">
        <Row label="Você">
          <div role="radiogroup" aria-label="Status inicial" className="flex flex-wrap gap-1.5">
            {STATUSES.map((status) => (
              <ChoiceButton
                key={status}
                checked={selectedStatus === status}
                disabled={isStatusDisabledForUnreleased(status, isUnreleased)}
                onClick={() => onSelectStatus(status)}
              >
                {SHELF_STATUS_LABELS[status]}
              </ChoiceButton>
            ))}
          </div>
        </Row>

        {selectedStatus && selectedStatus !== "quero-jogar" && (
          <Row label={selectedStatus === "finalizados" ? "Zerou no" : "Onde"}>
            <PlatformChoice options={quickPlatformOptions} value={selectedPlatform} onChange={onSelectPlatform} />
          </Row>
        )}

        {selectedStatus === "finalizados" && (
          <>
            <Row label="Conclusão">
              <div role="radiogroup" aria-label="Estilo de conclusão" className="flex flex-wrap gap-1.5">
                {TIERS.map(([tier, text]) => (
                  <ChoiceButton key={tier} checked={selectedCompletionTier === tier} onClick={() => onSelectCompletionTier(tier)}>
                    {text}
                  </ChoiceButton>
                ))}
              </div>
            </Row>
            <Row label="Ano">
              <select
                aria-label="Ano em que zerou"
                value={selectedCompletionYear}
                onChange={(e) => onSelectCompletionYear(e.target.value)}
                required
                className="font-hud-mono h-8 w-28 rounded-md bg-[#1a2030] px-2 text-xs tabular-nums text-zinc-100 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#8B5CF6]"
              >
                {buildCompletionYearOptions(releaseYear, maxYear).map((year) => (
                  <option key={year} value={String(year)}>
                    {year}
                  </option>
                ))}
              </select>
            </Row>
          </>
        )}

        {selectedStatus === "pausados" && (
          <Row label="Parei em">
            <input
              type="text"
              aria-label="Checkpoint de despedida (opcional)"
              maxLength={MAX_CHECKPOINT_LENGTH}
              value={pauseCheckpoint}
              onChange={(e) => onChangePauseCheckpoint(e.target.value.slice(0, MAX_CHECKPOINT_LENGTH))}
              placeholder="Opcional: falta pegar a chave azul"
              className="h-8 w-full rounded-md bg-[#1a2030] px-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#8B5CF6]"
            />
          </Row>
        )}
      </div>

      {isUnreleased && (
        <p className="font-hud-mono text-[11px] text-amber-200/90">
          {formatUnreleasedTag(releaseYear, firstReleaseDate)} — apenas Quero Jogar disponível até o lançamento.
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={!selectedStatus || isSubmitting || isPlatformInvalid || (selectedStatus === "finalizados" && !isYearValid)}
          className="botao-principal font-hud-mono px-5 py-2 text-xs font-semibold [--cor:#2dd4bf] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isSubmitting ? "Salvando..." : "Salvar Campanha"}
        </button>
      </div>
    </form>
  );
}
