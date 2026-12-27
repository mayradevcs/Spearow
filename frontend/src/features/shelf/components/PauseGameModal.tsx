import { useEffect, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { MAX_CHECKPOINT_LENGTH } from "../../../shared/constants/shelfStatus";

const QUICK_PROMPTS = ["Parei antes de ", "Falta pegar ", "Retomar em "];

export interface PauseGameModalProps {
  entry: ShelfEntryDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (
    entry: ShelfEntryDto,
    payload: { checkpointNote: string | null }
  ) => Promise<void>;
}

export function PauseGameModal({ entry, open, onOpenChange, onConfirm }: PauseGameModalProps) {
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !entry) return;
    setNote(entry.status === "pausados" ? (entry.lastCheckpointNote ?? entry.lastNote ?? "").slice(0, MAX_CHECKPOINT_LENGTH) : "");
    setIsSubmitting(false);
    setErrorMessage(null);
  }, [open, entry]);

  if (!entry) return null;

  const isAlreadyPaused = entry.status === "pausados";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await onConfirm(entry, { checkpointNote: note.trim() || null });
      onOpenChange(false);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Não foi possível pausar. Tente novamente.");
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto focus:outline-none">
          <div className="hud-cut-sm bg-white/20 p-px">
            <div className="hud-cut-sm bg-[#0B0F17]">
              <div className="flex items-start gap-3.5 border-b border-white/[0.12] px-5 py-4">
                {entry.coverUrl && <img src={entry.coverUrl} alt="" className="h-16 w-12 shrink-0 rounded-md object-cover" />}
                <div className="min-w-0 flex-1">
                  <Dialog.Title className="text-base font-semibold text-white">{entry.title}</Dialog.Title>
                  <Dialog.Description className="font-hud-mono mt-0.5 text-xs text-zinc-300">
                    {isAlreadyPaused ? "Editar a nota de pausa" : "Pausar"}
                  </Dialog.Description>
                </div>
                <Dialog.Close aria-label="Fechar modal" className="p-1 text-zinc-400 hover:text-white">
                  <X className="h-4 w-4" />
                </Dialog.Close>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3 px-5 py-4">
                <label htmlFor="nota-de-pausa" className="block text-lg text-white">
                  Onde você parou?
                </label>

                <div className="hud-cut-sm bg-[#FBBF24]/10 px-3 py-2.5">
                  <div className="font-hud-mono flex items-center justify-between text-[0.6875rem] text-[#FBBF24]">
                    <span>Nota de pausa (opcional)</span>
                    <span data-testid="pause-checkpoint-counter" className="text-zinc-400">
                      {note.length}/{MAX_CHECKPOINT_LENGTH}
                    </span>
                  </div>
                  <textarea
                    id="nota-de-pausa"
                    rows={3}
                    maxLength={MAX_CHECKPOINT_LENGTH}
                    value={note}
                    disabled={isSubmitting}
                    onChange={(e) => setNote(e.target.value.slice(0, MAX_CHECKPOINT_LENGTH))}
                    placeholder="Ex: Parei antes da dungeon de água, falta pegar a chave azul"
                    className="mt-1.5 w-full resize-none bg-transparent text-xs italic text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setNote((n) => (n.trim() ? `${n.trimEnd()} ${prompt.toLowerCase()}` : prompt).slice(0, MAX_CHECKPOINT_LENGTH))}
                      className="hud-cut-sm font-hud-mono bg-white/[0.07] px-2.5 py-1 text-[0.6875rem] text-zinc-300 hover:bg-white/[0.14] hover:text-white"
                    >
                      + {prompt.trim()}
                    </button>
                  ))}
                </div>

                {errorMessage && (
                  <p role="alert" className="text-xs text-rose-300">
                    {errorMessage}
                  </p>
                )}

                <div className="flex items-center justify-end gap-4 pt-1">
                  <Dialog.Close className="text-xs text-zinc-300 underline-offset-4 hover:text-white hover:underline">Cancelar</Dialog.Close>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="hud-cut-sm bg-[#FBBF24] px-4 py-2 text-xs font-semibold text-[#06110C] transition-[filter] hover:brightness-110 disabled:opacity-50"
                  >
                    {isSubmitting ? "Salvando..." : isAlreadyPaused ? "Salvar nota" : "Pausar"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
