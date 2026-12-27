import { useState, type FormEvent } from "react";
import type {
  CampaignRun,
  CompletionTier,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import {
  COMPLETED_CHANGE_WARNING,
  isStatusDisabledForUnreleased,
} from "../../../shared/constants/shelfStatus";
import { useRemoveDlcMark, useSaveDlcMark } from "../../../shared/dlc/dlcApi";
import { DlcList, type DlcDraft } from "../../../shared/dlc/DlcViews";
import { buildCompletionYearOptions } from "../../../shared/lib/completionOptions";
import {
  getErrorMessage,
  validateRunYear,
  type UpdateRunPayload,
} from "../lib/campaignDrawerHelpers";
import { CompletionTierButtons } from "../../../shared/ui/CompletionTierButtons";

export interface CampaignRunEditFormProps {
  run: CampaignRun;
  runNumber: number;
  targetEntryId: string;
  igdbId?: number;
  gameReplayPlatforms: string[];
  tierDurationLabels: Record<Exclude<CompletionTier, "None">, string | null>;
  releaseYear?: number | null;
  maxYear: number;
  isUnreleased?: boolean;
  onCancel: () => void;
  onStartDelete?: () => void;
  onUpdateRun: (
    userGameId: string,
    runId: string,
    payload: UpdateRunPayload
  ) => Promise<void>;
  onSuccessFeedback: (message: string) => void;
}

export function CampaignRunEditForm({
  run,
  runNumber,
  targetEntryId,
  igdbId,
  gameReplayPlatforms,
  tierDurationLabels,
  releaseYear,
  maxYear,
  isUnreleased = false,
  onCancel,
  onStartDelete,
  onUpdateRun,
  onSuccessFeedback,
}: CampaignRunEditFormProps) {
  const yearOptions = buildCompletionYearOptions(releaseYear, maxYear);
  const defaultYear =
    run.completedYear && yearOptions.includes(run.completedYear)
      ? String(run.completedYear)
      : String(yearOptions[0] ?? maxYear);

  const [editPlatform, setEditPlatform] = useState(run.platform);
  const [editStatus, setEditStatus] = useState<ShelfStatusSlug>(run.status);
  const [editYear, setEditYear] = useState(defaultYear);
  const [editTier, setEditTier] = useState<Exclude<CompletionTier, "None">>(
    run.completionTier !== "None" ? run.completionTier : "MainStory"
  );
  const [editError, setEditError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmedLoss, setConfirmedLoss] = useState(false);
  const [dlcDraft, setDlcDraft] = useState<DlcDraft>({});
  const saveDlc = useSaveDlcMark();
  const removeDlc = useRemoveDlcMark();

  const editRunPlatforms = gameReplayPlatforms.some(
    (p) => p.toLowerCase() === run.platform.trim().toLowerCase()
  )
    ? gameReplayPlatforms
    : [run.platform, ...gameReplayPlatforms].filter(Boolean);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanPlatform = editPlatform.trim();
    if (!cleanPlatform && editStatus !== "quero-jogar") {
      setEditError("Informe a plataforma desta run.");
      return;
    }
    const yearValidation = validateRunYear(
      editYear,
      editStatus,
      maxYear,
      releaseYear
    );
    if (yearValidation.error) {
      setEditError(yearValidation.error);
      return;
    }

    if (run.status === "finalizados" && editStatus !== "finalizados" && !confirmedLoss) {
      setConfirmedLoss(true);
      setEditError(`${COMPLETED_CHANGE_WARNING} Salve de novo para confirmar.`);
      return;
    }

    setEditError(null);
    setIsSaving(true);
    try {
      await onUpdateRun(targetEntryId, run.id, {
        ...(editStatus !== "quero-jogar" ? { platform: cleanPlatform } : {}),
        status: editStatus,
        completedYear:
          editStatus === "finalizados" ? yearValidation.parsedYear : null,
        completionTier: editStatus === "finalizados" ? editTier : "None",
      });
      // Depois da run: a DLC só pode avançar se o jogo base já saiu da fila.
      for (const [id, mark] of Object.entries(dlcDraft)) {
        const dlc = { runId: run.id, igdbId: Number(id) };
        if (mark) await saveDlc.mutateAsync({ ...dlc, ...mark });
        else await removeDlc.mutateAsync(dlc);
      }
      onCancel();
      onSuccessFeedback("Run atualizada com sucesso. Progressão recalculada.");
    } catch (err) {
      setEditError(getErrorMessage(err, "Não foi possível atualizar esta run."));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="mt-3 space-y-3 border-t border-white/[0.08] pt-3"
    >
      {editError && (
        <p role="alert" className="font-hud-mono text-[10px] text-rose-300">
          {editError}
        </p>
      )}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {editStatus !== "quero-jogar" && (
          <label className="block space-y-1">
            <span className="font-hud-mono block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              PLATAFORMA
            </span>
            <select
              aria-label="Plataforma da run"
              value={editPlatform}
              onChange={(e) => setEditPlatform(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-[11px] text-zinc-100 focus:border-[#38BDF8] focus:outline-none"
            >
              {!editPlatform && <option value="">Selecione</option>}
              {editRunPlatforms.map((plat) => (
                <option key={plat} value={plat}>
                  {plat}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="block space-y-1">
          <span className="font-hud-mono block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            STATUS
          </span>
          <select
            aria-label="Status da run"
            value={editStatus}
            onChange={(e) => {
              const nextStatus = e.target.value as ShelfStatusSlug;
              setEditStatus(nextStatus);
              if (
                nextStatus === "finalizados" &&
                (!editYear || !yearOptions.includes(Number(editYear)))
              ) {
                setEditYear(String(yearOptions[0] ?? maxYear));
              }
            }}
            className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-[11px] text-zinc-100 focus:border-[#38BDF8] focus:outline-none"
          >
            <option value="quero-jogar">Quero Jogar</option>
            <option
              value="jogando-agora"
              disabled={isStatusDisabledForUnreleased("jogando-agora", isUnreleased)}
            >
              Jogando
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
          </select>
        </label>
      </div>

      {editStatus === "finalizados" && (
        <>
          <div className="space-y-1">
            <span className="font-hud-mono block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              ANO DE CONCLUSÃO
            </span>
            <select
              aria-label="Ano que zerou na run"
              value={editYear}
              onChange={(e) => setEditYear(e.target.value)}
              required
              className="font-hud-mono w-full rounded-md border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-[11px] tabular-nums text-zinc-100 focus:border-[#8B5CF6] focus:outline-none"
            >
              {yearOptions.map((year) => (
                <option key={year} value={String(year)}>
                  {year}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <span className="font-hud-mono block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              ESTILO DE JOGO
            </span>
            <CompletionTierButtons
              value={editTier}
              onChange={setEditTier}
              tierDurationLabels={tierDurationLabels}
              bgClass="bg-[#161C2B]"
              platinumLabel="100% / Platina"
            />
          </div>
        </>
      )}

      <DlcList
        igdbId={igdbId}
        run={{ ...run, status: editStatus }}
        editing={{ draft: dlcDraft, onDraftChange: setDlcDraft }}
      />

      <div className="flex items-center justify-between gap-2 pt-1">
        {onStartDelete ? (
          <button
            type="button"
            onClick={onStartDelete}
            aria-label={`Excluir campanha ${runNumber}`}
            className="font-hud-mono text-[10px] text-zinc-500 underline underline-offset-4 transition-colors hover:text-zinc-300"
          >
            Excluir campanha
          </button>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-white/10 bg-[#161C2B] px-2.5 py-1.5 text-[10px] text-zinc-300 transition-colors hover:text-white"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-md border border-[#10B981]/60 bg-[#10B981]/20 px-3 py-1.5 text-[10px] font-semibold text-[#6EE7B7] transition-colors hover:bg-[#10B981]/30 disabled:opacity-50"
          >
            {isSaving ? "Salvando..." : "Salvar Alterações"}
          </button>
        </div>
      </div>
    </form>
  );
}
