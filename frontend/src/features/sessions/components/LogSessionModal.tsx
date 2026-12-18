import { useEffect, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { BookmarkCheck, Sparkles } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { ApiError } from "../../../shared/api/apiClient";
import { formatDurationCompact } from "../../../shared/lib/formatters";
import { MAX_CHECKPOINT_LENGTH } from "../../../shared/lib/sessionDuration";
import { RadialDurationPicker } from "../../../shared/ui/RadialDurationPicker";
import { ShelfEntryModalShell } from "../../../shared/ui/ShelfEntryModalShell";
import { useAuth } from "../../../app/AuthContext";
import {
  buildLogSessionPayload,
  useLogSessionMutation,
} from "../api/sessionsApi";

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

  const isCompletedEntry = entry.status === "finalizados";
  const isPausedResume = entry.status === "pausados";
  const isAutoPromote = entry.status === "quero-jogar" || isPausedResume;
  const savedCheckpoint = entry.lastCheckpointNote ?? entry.lastNote;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (isCompletedEntry) {
      setErrorMessage(
        "Jogos zerados não aceitam novas sessões. Inicie um replay ou altere o estado do jogo."
      );
      return;
    }

    if (!isAuthenticated) {
      onOpenChange(false);
      openAuthModal("login");
      return;
    }

    try {
      const resolvedShelfEntryId = onBeforeSubmit
        ? await onBeforeSubmit()
        : entry.id;
      await logSessionMutation.mutateAsync(
        buildLogSessionPayload(
          entry,
          resolvedShelfEntryId,
          durationMinutes,
          checkpointNote
        )
      );
      onOpenChange(false);
      onLogged?.(isAutoPromote);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : "Não foi possível registrar a sessão. Tente novamente."
      );
    }
  };

  return (
    <ShelfEntryModalShell
      entry={entry}
      open={open}
      onOpenChange={onOpenChange}
      badge={
        isAutoPromote ? (
          <span
            className={`font-hud-mono inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
              isPausedResume
                ? "border-[#F59E0B]/45 bg-[#F59E0B]/15 text-[#FCD34D]"
                : "border-[#10B981]/40 bg-[#10B981]/15 text-[#10B981]"
            }`}
          >
            <Sparkles className="h-3 w-3" />
            {isPausedResume
              ? "Retoma para Jogando Agora"
              : "Move para Jogando Agora"}
          </span>
        ) : null
      }
      subtitle={`Registrar sessão manual • ${entry.platform}`}
      description={`Registrar sessão manual • ${entry.platform}`}
    >
      <form onSubmit={handleSubmit} className="space-y-5 p-6">
        {isPausedResume && savedCheckpoint && (
          <div className="flex items-start gap-2 rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/[0.08] px-3.5 py-2.5 text-xs text-[#FDE68A]">
            <BookmarkCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FBBF24]" />
            <p className="leading-relaxed">
              <span className="font-hud-mono mr-1 text-[10px] uppercase tracking-wider text-[#FBBF24]">
                Onde você parou:
              </span>
              “{savedCheckpoint}”
            </p>
          </div>
        )}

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
            rows={3}
            maxLength={MAX_CHECKPOINT_LENGTH}
            value={checkpointNote}
            onChange={(e) =>
              setCheckpointNote(e.target.value.slice(0, MAX_CHECKPOINT_LENGTH))
            }
            placeholder="Ex: Cheguei ao Ato II e desbloqueei o santuário..."
            className="checkpoint-note-pad w-full resize-none rounded-lg px-3.5 py-2 text-sm"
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
              className="rounded-xl border border-white/10 bg-[#161C2B] px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-[#1b2234] hover:text-zinc-100"
            >
              Cancelar
            </button>
          </Dialog.Close>

          <button
            type="submit"
            disabled={logSessionMutation.isPending || isCompletedEntry}
            className="font-hud-mono rounded-xl border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#38BDF8]/30 hud-glow-cyan active:scale-[0.98] disabled:opacity-50"
          >
            {logSessionMutation.isPending
              ? "Salvando..."
              : `Salvar ${formatDurationCompact(durationMinutes)}`}
          </button>
        </div>
      </form>
    </ShelfEntryModalShell>
  );
}
