import { useState, type FormEvent } from "react";
import { Minus, Plus } from "lucide-react";
import type {
  GameSessionItemDto,
  UpdateSessionRequestDto,
} from "../../../shared/api/types";
import {
  DURATION_STEP_MINUTES,
  MAX_CHECKPOINT_LENGTH,
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
} from "../../../shared/lib/sessionDuration";
import {
  QUICK_DURATION_PRESETS,
  extractIsoDatePart,
  getErrorMessage,
} from "../lib/campaignDrawerHelpers";

export interface SaveSlotEditFormProps {
  session: GameSessionItemDto;
  minDate?: string;
  isMutating: boolean;
  onCancel: () => void;
  onSave: (
    sessionId: string,
    payload: UpdateSessionRequestDto
  ) => Promise<void>;
}

export function SaveSlotEditForm({
  session,
  minDate,
  isMutating,
  onCancel,
  onSave,
}: SaveSlotEditFormProps) {
  const [editMinutes, setEditMinutes] = useState(session.durationMinutes);
  const [isEditingMinutes, setIsEditingMinutes] = useState(false);
  const [editDate, setEditDate] = useState(
    extractIsoDatePart(session.playedAt)
  );
  const [editNote, setEditNote] = useState(
    (session.checkpointNote ?? "").slice(0, MAX_CHECKPOINT_LENGTH)
  );
  const [editError, setEditError] = useState<string | null>(null);

  const clampedMinutes = Number.isFinite(editMinutes)
    ? Math.max(0, Math.round(editMinutes))
    : 0;
  const formattedHours = String(Math.floor(clampedMinutes / 60)).padStart(
    2,
    "0"
  );
  const formattedMins = String(clampedMinutes % 60).padStart(2, "0");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setEditError(null);

    if (
      !Number.isFinite(editMinutes) ||
      editMinutes < MIN_DURATION_MINUTES ||
      editMinutes > MAX_DURATION_MINUTES
    ) {
      setEditError(
        `A duração deve estar entre ${MIN_DURATION_MINUTES} e ${MAX_DURATION_MINUTES} minutos.`
      );
      return;
    }

    const originalDatePart = extractIsoDatePart(session.playedAt);
    if (minDate && editDate && editDate < minDate) {
      setEditError(
        `A data da sessão não pode ser anterior ao lançamento do jogo (${minDate.slice(0, 4)}).`
      );
      return;
    }

    let resolvedPlayedAt: string | undefined;
    if (editDate && editDate !== originalDatePart) {
      resolvedPlayedAt = `${editDate}T12:00:00.000Z`;
    } else if (session.playedAt) {
      resolvedPlayedAt = session.playedAt;
    }

    const trimmedNote = editNote.trim().slice(0, MAX_CHECKPOINT_LENGTH);
    try {
      await onSave(session.id, {
        durationMinutes: Math.round(editMinutes),
        checkpointNote: trimmedNote.length > 0 ? trimmedNote : null,
        ...(resolvedPlayedAt ? { playedAt: resolvedPlayedAt } : {}),
      });
      onCancel();
    } catch (err) {
      setEditError(
        getErrorMessage(err, "Não foi possível atualizar o save slot.")
      );
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="mt-3 space-y-3 border-t border-white/[0.08] pt-3"
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-hud-mono text-[0.625rem] uppercase tracking-wider text-zinc-400">
            Duração da sessão
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-hud-mono text-[0.625rem] uppercase tracking-wider text-zinc-400 mr-0.5">
              Presets
            </span>
            {QUICK_DURATION_PRESETS.map((preset) => (
              <button
                key={preset.minutes}
                type="button"
                disabled={isMutating}
                onClick={() => setEditMinutes(preset.minutes)}
                className={`font-hud-mono rounded-md border px-2 py-0.5 text-[0.6875rem] transition-colors ${
                  editMinutes === preset.minutes
                    ? "border-[#38BDF8]/70 bg-[#38BDF8]/20 text-white"
                    : "border-white/10 bg-[#161C2B] text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-stretch overflow-hidden rounded-md border border-white/10 bg-[#0B0F17]">
            <button
              type="button"
              aria-label="Diminuir 15 minutos"
              disabled={isMutating || editMinutes <= MIN_DURATION_MINUTES}
              onClick={() =>
                setEditMinutes((prev) =>
                  Math.max(MIN_DURATION_MINUTES, prev - DURATION_STEP_MINUTES)
                )
              }
              className="flex items-center justify-center border-r border-white/10 bg-[#161C2B] px-3 py-2 text-zinc-300 transition-colors hover:bg-[#1e2638] hover:text-white disabled:opacity-40"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>

            {isEditingMinutes ? (
              <input
                type="number"
                aria-label="Duração em minutos"
                autoFocus
                min={MIN_DURATION_MINUTES}
                max={MAX_DURATION_MINUTES}
                value={editMinutes}
                disabled={isMutating}
                onChange={(e) => setEditMinutes(Number(e.target.value))}
                onBlur={() => setIsEditingMinutes(false)}
                className="font-hud-mono w-[108px] bg-transparent px-3 py-2 text-center text-xs font-semibold tabular-nums text-zinc-100 focus:outline-none"
              />
            ) : (
              <button
                type="button"
                aria-label="Duração em minutos"
                title="Clique para editar em minutos"
                disabled={isMutating}
                onClick={() => setIsEditingMinutes(true)}
                className="font-hud-mono min-w-[108px] px-4 py-2 text-center text-xs tabular-nums transition-colors hover:bg-white/[0.03]"
              >
                <span className="font-bold text-zinc-100">{formattedHours}</span>
                <span className="text-zinc-400">h </span>
                <span className="font-bold text-zinc-100">{formattedMins}</span>
                <span className="text-zinc-400">m</span>
              </button>
            )}

            <button
              type="button"
              aria-label="Aumentar 15 minutos"
              disabled={isMutating || editMinutes >= MAX_DURATION_MINUTES}
              onClick={() =>
                setEditMinutes((prev) =>
                  Math.min(MAX_DURATION_MINUTES, prev + DURATION_STEP_MINUTES)
                )
              }
              className="flex items-center justify-center border-l border-white/10 bg-[#161C2B] px-3 py-2 text-zinc-300 transition-colors hover:bg-[#1e2638] hover:text-white disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <input
            type="date"
            aria-label="Data da sessão"
            value={editDate}
            min={minDate}
            disabled={isMutating}
            onChange={(e) => setEditDate(e.target.value)}
            className="font-hud-mono ml-auto rounded-md border border-white/10 bg-[#0B0F17] px-3 py-2 text-xs text-zinc-100 focus:border-[#38BDF8] focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-[0.6875rem]">
          <label
            htmlFor={`edit-note-${session.id}`}
            className="font-hud-mono uppercase tracking-wider text-zinc-400"
          >
            Checkpoint
          </label>
          <span
            data-testid="edit-slot-counter"
            className={`font-hud-mono tabular-nums ${
              editNote.length >= MAX_CHECKPOINT_LENGTH
                ? "text-amber-300"
                : "text-zinc-400"
            }`}
          >
            {editNote.length}/{MAX_CHECKPOINT_LENGTH}
          </span>
        </div>
        <textarea
          id={`edit-note-${session.id}`}
          aria-label="Anotação do checkpoint"
          rows={3}
          maxLength={MAX_CHECKPOINT_LENGTH}
          value={editNote}
          disabled={isMutating}
          onChange={(e) =>
            setEditNote(e.target.value.slice(0, MAX_CHECKPOINT_LENGTH))
          }
          placeholder="Descreva esse momento da campanha (opcional)"
          className="checkpoint-note-pad w-full resize-none rounded-lg px-3.5 py-2 text-xs"
        />
      </div>

      {editError && (
        <p
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[0.6875rem] text-rose-200"
        >
          {editError}
        </p>
      )}

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          disabled={isMutating}
          onClick={onCancel}
          className="rounded-md border border-white/10 bg-[#161C2B] px-3 py-1.5 text-xs text-zinc-300 hover:text-white"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isMutating}
          className="hud-cut-sm font-hud-mono border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#38BDF8]/30 disabled:opacity-50"
        >
          {isMutating ? "Salvando..." : "Salvar alterações"}
        </button>
      </div>
    </form>
  );
}
