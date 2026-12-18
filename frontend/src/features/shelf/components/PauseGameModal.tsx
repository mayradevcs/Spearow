import { useEffect, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { BookmarkCheck, PauseCircle } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { MAX_CHECKPOINT_LENGTH } from "../../../shared/constants/shelfStatus";
import { ShelfEntryModalShell } from "../../../shared/ui/ShelfEntryModalShell";

const QUICK_FAREWELL_PROMPTS = [
  "Parei antes de ",
  "Falta pegar ",
  "Retomar em ",
];

export interface PauseGameModalProps {
  entry: ShelfEntryDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (
    entry: ShelfEntryDto,
    payload: { checkpointNote: string | null }
  ) => Promise<void>;
}

export function PauseGameModal({
  entry,
  open,
  onOpenChange,
  onConfirm,
}: PauseGameModalProps) {
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !entry) return;
    const existing = entry.lastCheckpointNote ?? entry.lastNote ?? "";
    setNote(
      entry.status === "pausados"
        ? existing.slice(0, MAX_CHECKPOINT_LENGTH)
        : ""
    );
    setErrorMessage(null);
    setIsSubmitting(false);
  }, [open, entry]);

  if (!entry) return null;

  const existingCheckpoint = entry.lastCheckpointNote ?? entry.lastNote;
  const isAlreadyPaused = entry.status === "pausados";
  const trimmedNote = note.trim().slice(0, MAX_CHECKPOINT_LENGTH);

  const submitLabel = isSubmitting
    ? "Salvando..."
    : isAlreadyPaused
      ? "Salvar checkpoint"
      : trimmedNote.length > 0
        ? "Pausar com checkpoint"
        : "Pausar sem nova nota";

  const handleApplyPrompt = (prefix: string) => {
    setNote((prev) => {
      const next =
        prev.trim().length === 0
          ? prefix
          : `${prev.trimEnd()} ${prefix.toLowerCase()}`;
      return next.slice(0, MAX_CHECKPOINT_LENGTH);
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      await onConfirm(entry, {
        checkpointNote: trimmedNote.length > 0 ? trimmedNote : null,
      });
      onOpenChange(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Não foi possível pausar a campanha. Tente novamente."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ShelfEntryModalShell
      entry={entry}
      open={open}
      onOpenChange={onOpenChange}
      badge={
        <p className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#FBBF24]">
          <PauseCircle className="h-3 w-3" />
          <span>[ SAVE POINT // PAUSAR SEM CULPA ]</span>
        </p>
      }
      subtitle="Deixe um checkpoint de despedida para lembrar onde parou."
      description="Tire o peso da fila ativa sem perder o fio da história. Deixe um checkpoint de despedida para lembrar exatamente onde parou quando voltar."
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-6">
        {!isAlreadyPaused && existingCheckpoint && (
          <div className="flex items-start gap-2 rounded-xl border border-[#F59E0B]/25 bg-[#F59E0B]/[0.07] px-3 py-2 text-xs text-zinc-300">
            <BookmarkCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FBBF24]" />
            <p className="leading-relaxed">
              Último checkpoint salvo:{" "}
              <span className="text-zinc-100">“{existingCheckpoint}”</span> —
              deixe em branco para mantê-lo.
            </p>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label
              htmlFor="pause-checkpoint-input"
              className="font-medium text-zinc-300"
            >
              Checkpoint de despedida (opcional)
            </label>
            <span
              data-testid="pause-checkpoint-counter"
              className={`font-hud-mono tabular-nums ${
                note.length >= MAX_CHECKPOINT_LENGTH
                  ? "text-amber-300"
                  : "text-zinc-400"
              }`}
            >
              {note.length}/{MAX_CHECKPOINT_LENGTH}
            </span>
          </div>

          <textarea
            id="pause-checkpoint-input"
            aria-label="Checkpoint de despedida"
            rows={3}
            maxLength={MAX_CHECKPOINT_LENGTH}
            value={note}
            disabled={isSubmitting}
            onChange={(e) =>
              setNote(e.target.value.slice(0, MAX_CHECKPOINT_LENGTH))
            }
            placeholder="Ex: Parei antes da dungeon de água — falta pegar a chave azul"
            className="checkpoint-note-pad w-full resize-none rounded-lg px-3.5 py-2 text-sm"
          />

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {QUICK_FAREWELL_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isSubmitting}
                onClick={() => handleApplyPrompt(prompt)}
                className="font-hud-mono rounded-md border border-white/10 bg-[#161C2B] px-2 py-0.5 text-[10px] text-zinc-400 transition-colors hover:border-[#F59E0B]/45 hover:text-[#FCD34D]"
              >
                + {prompt.trim()}
              </button>
            ))}
          </div>
        </div>

        {errorMessage && (
          <p
            role="alert"
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
          >
            {errorMessage}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Dialog.Close asChild>
            <button
              type="button"
              className="rounded-xl border border-white/10 bg-[#161C2B] px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-[#1b2234] hover:text-zinc-100"
            >
              Cancelar
            </button>
          </Dialog.Close>

          <button
            type="submit"
            disabled={isSubmitting}
            className="font-hud-mono rounded-xl border border-[#F59E0B]/60 bg-[#F59E0B]/20 px-4 py-2 text-xs font-semibold text-[#FDE68A] shadow-sm transition-all hover:bg-[#F59E0B]/30 active:scale-[0.98] disabled:opacity-50"
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </ShelfEntryModalShell>
  );
}
