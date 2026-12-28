import { useState, type FormEvent } from "react";
import { Calendar, Trophy, type LucideIcon } from "lucide-react";
import { PlatformIcon } from "../../../shared/ui/PlatformIcon";
import type {
  CampaignRun,
  CompletionTier,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import {
  COMPLETED_CHANGE_WARNING,
  COMPLETED_TIER_LABEL,
  getShelfStatusMeta,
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
import { ShelfFilterDropdown } from "../../../shared/ui/ShelfFilterDropdown";

const TIERS = Object.keys(COMPLETED_TIER_LABEL).filter((tier) => tier !== "None") as Exclude<CompletionTier, "None">[];
const RUN_STATUS_LABELS: Record<ShelfStatusSlug, string> = { "quero-jogar": "Quero Jogar", "jogando-agora": "Jogando", pausados: "Pausado", finalizados: "Zerado" };
const RUN_STATUSES = Object.keys(RUN_STATUS_LABELS) as ShelfStatusSlug[];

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

  const changeStatus = (nextStatus: ShelfStatusSlug) => {
    setEditStatus(nextStatus);
    if (nextStatus === "finalizados" && (!editYear || !yearOptions.includes(Number(editYear)))) {
      setEditYear(String(yearOptions[0] ?? maxYear));
    }
  };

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
      className="mt-3 space-y-2.5 [&_[data-campo]_[aria-haspopup]]:w-48 [&_[aria-label^=Status]]:w-48 [&_[aria-haspopup]]:justify-between"
    >
      <p className="font-hud-mono text-xs font-semibold uppercase tracking-widest text-[#C4B5FD]">Editando run #{runNumber}</p>
      {editError && (
        <p role="alert" className="font-hud-mono text-xs text-rose-300">
          {editError}
        </p>
      )}
      {editStatus === "finalizados" && (
        <>
          <div data-campo className="flex items-center justify-between gap-3">
            <span className="font-hud-mono text-xs text-zinc-200">Como zerou</span>
            <ShelfFilterDropdown
              label="Como você zerou"
              activeLabel={COMPLETED_TIER_LABEL[editTier]}
              value={editTier}
              icon={Trophy}
              align="right"
              showAllOption={false}
              options={TIERS.map((tier) => ({ value: tier, label: COMPLETED_TIER_LABEL[tier], hint: tierDurationLabels[tier] ?? undefined }))}
              onChange={(tier) => setEditTier(tier as (typeof TIERS)[number])}
            />
          </div>
          <div data-campo className="flex items-center justify-between gap-3">
            <span className="font-hud-mono text-xs text-zinc-200">Ano</span>
            <ShelfFilterDropdown
              label="Ano que zerou na run"
              activeLabel={editYear}
              value={editYear}
              icon={Calendar}
              align="right"
              showAllOption={false}
              options={yearOptions.map((year) => ({ value: String(year), label: String(year) }))}
              onChange={setEditYear}
            />
          </div>
        </>
      )}

      {editStatus !== "quero-jogar" && (
        <div data-campo className="flex items-center justify-between gap-3">
          <span className="font-hud-mono text-xs text-zinc-200">Plataforma</span>
          <ShelfFilterDropdown
            label="Plataforma da run"
            activeLabel={editPlatform || "Selecione"}
            value={editPlatform}
            icon={((props: { className?: string }) => <PlatformIcon platform={editPlatform} className={props.className ?? ""} />) as unknown as LucideIcon}
            align="right"
            showAllOption={false}
            options={editRunPlatforms.map((plat) => ({ value: plat, label: plat }))}
            onChange={setEditPlatform}
          />
        </div>
      )}

      <DlcList
        igdbId={igdbId}
        run={{ ...run, status: editStatus }}
        editing={{ draft: dlcDraft, onDraftChange: setDlcDraft }}
      />

      <div data-campo className="flex items-center justify-between gap-3">
        <span className="font-hud-mono text-xs text-zinc-200">Situação da run</span>
        <ShelfFilterDropdown
          label="Status da run"
          activeLabel={RUN_STATUS_LABELS[editStatus]}
          value={editStatus}
          icon={getShelfStatusMeta(editStatus).icon}
          align="right"
          showAllOption={false}
          options={RUN_STATUSES.filter((status) => !isStatusDisabledForUnreleased(status, isUnreleased)).map((status) => ({ value: status, label: RUN_STATUS_LABELS[status] }))}
          onChange={(status) => changeStatus(status as ShelfStatusSlug)}
        />
      </div>

      <div className="flex items-center justify-between gap-2 pt-2">
        {onStartDelete ? (
          <button
            type="button"
            onClick={onStartDelete}
            aria-label={`Excluir campanha ${runNumber}`}
            className="font-hud-mono text-xs text-rose-300 underline underline-offset-4 hover:text-rose-200"
          >
            Excluir run
          </button>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-3">
          <button type="button" onClick={onCancel} className="text-xs text-zinc-300 underline-offset-4 hover:text-white hover:underline">
            Cancelar
          </button>
          <button type="submit" disabled={isSaving} className="botao-principal px-5 py-2 text-xs font-semibold disabled:opacity-50 [--cor:#34d399]">
            {isSaving ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </div>
    </form>
  );
}
