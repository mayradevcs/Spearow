import { useEffect, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import { Sparkles, X } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { ApiError } from "../../../shared/api/apiClient";
import { formatDurationCompact } from "../../../shared/lib/formatters";
import { useAuth } from "../../../app/AuthContext";
import { useLogSessionMutation } from "../api/sessionsApi";
import { RadialDurationPicker } from "./RadialDurationPicker";

export const MAX_CHECKPOINT_LENGTH = 140;

export interface LogSessionModalProps {
  entry: ShelfEntryDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLogged?: (wasPromotedToPlaying: boolean) => void;
  onBeforeSubmit?: () => Promise<string>;
}

export function LogSessionModal({
  entry,
  open,
  onOpenChange,
  onLogged,
  onBeforeSubmit,
}: LogSessionModalProps) {
  const { isAuthenticated, openAuthModal } = useAuth();
  const logSessionMutation = useLogSessionMutation();

  const [durationMinutes, setDurationMinutes] = useState(60);
  const [checkpointNote, setCheckpointNote] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDurationMinutes(60);
      setCheckpointNote("");
      setErrorMessage(null);
    }
  }, [open, entry?.id]);

  if (!entry) return null;

  const isBacklogPromotion = entry.status === "quero-jogar";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!isAuthenticated) {
      onOpenChange(false);
      openAuthModal("login");
      return;
    }

    const trimmedNote = checkpointNote.trim().slice(0, MAX_CHECKPOINT_LENGTH);

    try {
      const resolvedShelfEntryId = onBeforeSubmit
        ? await onBeforeSubmit()
        : entry.id;
      await logSessionMutation.mutateAsync({
        shelfEntryId: resolvedShelfEntryId,
        durationMinutes,
        checkpointNote: trimmedNote.length > 0 ? trimmedNote : null,
      });
      onOpenChange(false);
      onLogged?.(isBacklogPromotion);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Não foi possível registrar a sessão. Tente novamente.");
      }
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm"
              />
            </Dialog.Overlay>

            <Dialog.Content asChild>
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 10 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                className="hud-panel hud-brackets fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl shadow-2xl focus:outline-none"
              >
                {/* Header com Ambient Cover Glow */}
                <div className="relative overflow-hidden border-b border-white/[0.08] px-6 pb-4 pt-5">
                  {entry.coverUrl && (
                    <img
                      src={entry.coverUrl}
                      alt=""
                      aria-hidden="true"
                      data-testid="modal-ambient-glow"
                      className="pointer-events-none absolute -top-10 left-0 h-44 w-full scale-125 object-cover blur-3xl opacity-20"
                    />
                  )}

                  <div className="relative flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <img
                        src={entry.coverUrl}
                        alt={entry.title}
                        className="h-16 w-11 shrink-0 rounded-lg border border-white/10 object-cover bg-[#06070A] shadow-md"
                      />
                      <div className="min-w-0">
                        <Dialog.Title className="font-pixel truncate text-lg font-bold tracking-tight text-zinc-100">
                          {entry.title}
                        </Dialog.Title>
                        <Dialog.Description className="font-hud-mono mt-0.5 text-[11px] text-zinc-400">
                          Registrar sessão manual • {entry.platform}
                        </Dialog.Description>
                        {isBacklogPromotion && (
                          <span className="font-hud-mono mt-1.5 inline-flex items-center gap-1 rounded-md border border-[#10B981]/40 bg-[#10B981]/15 px-2 py-0.5 text-[10px] font-semibold text-[#10B981]">
                            <Sparkles className="h-3 w-3" />
                            Move para Jogando Agora
                          </span>
                        )}
                      </div>
                    </div>

                    <Dialog.Close
                      aria-label="Fechar modal"
                      className="rounded-lg border border-white/[0.08] bg-[#06070A]/90 p-1.5 text-zinc-400 transition-colors hover:text-zinc-100"
                    >
                      <X className="h-4 w-4" />
                    </Dialog.Close>
                  </div>
                </div>

                {/* Corpo do modal */}
                <form onSubmit={handleSubmit} className="space-y-5 p-6">
                  <RadialDurationPicker
                    value={durationMinutes}
                    onChange={setDurationMinutes}
                    disabled={logSessionMutation.isPending}
                  />

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor="checkpoint-note-input"
                        className="font-medium text-zinc-300"
                      >
                        Checkpoint da história (opcional)
                      </label>
                      <span
                        data-testid="checkpoint-counter"
                        className={`font-hud-mono tabular-nums ${
                          checkpointNote.length >= MAX_CHECKPOINT_LENGTH
                            ? "text-amber-300"
                            : "text-zinc-400"
                        }`}
                      >
                        {checkpointNote.length}/{MAX_CHECKPOINT_LENGTH}
                      </span>
                    </div>
                    <textarea
                      id="checkpoint-note-input"
                      rows={2}
                      maxLength={MAX_CHECKPOINT_LENGTH}
                      value={checkpointNote}
                      onChange={(e) =>
                        setCheckpointNote(
                          e.target.value.slice(0, MAX_CHECKPOINT_LENGTH)
                        )
                      }
                      placeholder="Ex: Cheguei ao Ato II e desbloqueei o santuário..."
                      className="w-full resize-none rounded-xl border border-white/[0.08] bg-[#06070A] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
                    />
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
                        className="rounded-xl border border-white/[0.08] bg-[#06070A] px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:text-zinc-100"
                      >
                        Cancelar
                      </button>
                    </Dialog.Close>

                    <button
                      type="submit"
                      disabled={logSessionMutation.isPending}
                      className="font-hud-mono rounded-xl border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#38BDF8]/30 hud-glow-cyan active:scale-[0.98] disabled:opacity-50"
                    >
                      {logSessionMutation.isPending
                        ? "Salvando..."
                        : `Salvar ${formatDurationCompact(durationMinutes)}`}
                    </button>
                  </div>
                </form>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
