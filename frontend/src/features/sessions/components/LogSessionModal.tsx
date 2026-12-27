import { useEffect, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { ApiError } from "../../../shared/api/apiClient";
import { formatDurationCompact } from "../../../shared/lib/formatters";
import { MAX_CHECKPOINT_LENGTH } from "../../../shared/lib/sessionDuration";
import { buildRunPlatformOptions } from "../../../shared/constants/platforms";
import { PlatformChoice } from "../../../shared/ui/PlatformChoice";
import { Ps2MemoryCardIcon } from "../../../shared/ui/Ps2MemoryCardIcon";
import { RadialDurationPicker } from "../../../shared/ui/RadialDurationPicker";
import { useAuth } from "../../../app/AuthContext";
import { useDlcMarks, useGameDlcs } from "../../../shared/dlc/dlcApi";
import type { ShelfEntryWithDlc } from "../../../shared/dlc/dlcEntries";
import {
  buildLogSessionPayload,
  useLogSessionMutation,
} from "../api/sessionsApi";

export interface LogSessionModalProps {
  entry: ShelfEntryDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLogged?: (wasPromotedToPlaying: boolean) => void;
}

export function LogSessionModal({
  entry,
  open,
  onOpenChange,
  onLogged,
}: LogSessionModalProps) {
  const { isAuthenticated, openAuthModal } = useAuth();
  const logSessionMutation = useLogSessionMutation();

  const [durationMinutes, setDurationMinutes] = useState(60);
  const [checkpointNote, setCheckpointNote] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [platform, setPlatform] = useState("");
  const [choice, setChoice] = useState<number | null>(null);
  const cardDlc = (entry as ShelfEntryWithDlc | null)?.dlc;
  const marks = useDlcMarks();
  const gameDlcs = useGameDlcs(cardDlc ? null : entry?.igdbId);

  useEffect(() => {
    if (open) {
      setDurationMinutes(60);
      setCheckpointNote("");
      setErrorMessage(null);
      setPlatform("");
      setChoice(null);
    }
  }, [open, entry?.id]);

  if (!entry) return null;

  const run = entry.runs?.at(-1);
  const runMarks = marks.filter((mark) => mark.runId === run?.id);
  // No card da DLC não há o que escolher; no do jogo, só entram as DLCs ainda não zeradas.
  const openDlcs =
    entry.status === "quero-jogar"
      ? []
      : gameDlcs.filter((dlc) => runMarks.find((mark) => mark.igdbId === dlc.igdbId)?.status !== "finalizados");
  const baseCompleted = !cardDlc && run?.status === "finalizados";
  const playingDlc = openDlcs.find((dlc) => runMarks.some((mark) => mark.igdbId === dlc.igdbId && mark.status === "jogando-agora"));
  // 0 é o jogo base: o padrão, a não ser que ele já esteja zerado.
  const dlcIgdbId = cardDlc?.igdbId ?? choice ?? (baseCompleted ? (playingDlc ?? openDlcs[0])?.igdbId : 0) ?? 0;
  const options = [
    ...(baseCompleted ? [] : [{ id: 0, label: "Jogo base" }]),
    ...openDlcs.map((dlc) => ({ id: dlc.igdbId, label: dlc.name })),
  ];
  const isCompletedEntry = baseCompleted && !dlcIgdbId;
  const isPausedResume = entry.status === "pausados";
  const isAutoPromote = entry.status === "quero-jogar" || isPausedResume;
  const needsPlatform = entry.status === "quero-jogar" && !cardDlc;
  const chosenMark = runMarks.find((mark) => mark.igdbId === dlcIgdbId);
  const savedCheckpoint = dlcIgdbId ? chosenMark?.lastCheckpointNote : (entry.lastCheckpointNote ?? entry.lastNote);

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
      await logSessionMutation.mutateAsync(
        buildLogSessionPayload(
          entry,
          cardDlc?.baseEntryId ?? entry.id,
          durationMinutes,
          checkpointNote,
          needsPlatform ? platform : undefined,
          dlcIgdbId || undefined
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

  const cor = isPausedResume ? "text-[#FBBF24]" : "text-[#34D399]";
  const slot = entry.sessionCount + 1;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto focus:outline-none">
          <div className="hud-cut-sm bg-white/20 p-px">
            <div className="hud-cut-sm bg-[#0B0F17]">
              <div className="flex items-start gap-3.5 border-b border-white/[0.12] px-5 py-4">
                {entry.coverUrl && (
                  <img src={entry.coverUrl} alt="" className="h-16 w-12 shrink-0 rounded-md object-cover" />
                )}
                <div className="min-w-0 flex-1">
                  <Dialog.Title className="text-base font-semibold text-white">{entry.title}</Dialog.Title>
                  <Dialog.Description className="font-hud-mono mt-0.5 text-xs text-zinc-300">
                    {cardDlc ? `DLC de ${cardDlc.baseTitle} · ` : ""}Registrar sessão
                    {!needsPlatform && (
                      <>
                        {" "}
                        no <span className="text-white">{entry.platform}</span>
                      </>
                    )}
                  </Dialog.Description>
                  {isAutoPromote && (
                    <p className={`font-hud-mono mt-0.5 text-[11px] ${cor}`}>
                      {isPausedResume ? "Retoma para Jogando Agora" : "Move para Jogando Agora"}
                    </p>
                  )}
                </div>
                <Dialog.Close aria-label="Fechar modal" className="p-1 text-zinc-400 hover:text-white">
                  <X className="h-4 w-4" />
                </Dialog.Close>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
                {!cardDlc && openDlcs.length > 0 && (
                  <div role="radiogroup" aria-label="O que você jogou" className="font-hud-mono flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    {options.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        role="radio"
                        aria-checked={dlcIgdbId === option.id}
                        onClick={() => setChoice(option.id)}
                        className={`cursor-pointer border-b-2 pb-1 ${
                          dlcIgdbId === option.id ? "border-[#8B5CF6] text-white" : "border-transparent text-zinc-400 hover:text-white"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                )}

                {needsPlatform && (
                  <div className="space-y-1.5">
                    <p className="font-hud-mono text-[11px] uppercase tracking-wider text-zinc-400">Onde você está jogando?</p>
                    <PlatformChoice
                      options={buildRunPlatformOptions(
                        entry.officialPlatforms?.length ? entry.officialPlatforms : entry.platforms
                      )}
                      value={platform}
                      onChange={setPlatform}
                    />
                  </div>
                )}

                <RadialDurationPicker
                  value={durationMinutes}
                  onChange={setDurationMinutes}
                  disabled={logSessionMutation.isPending}
                />

                <p className="font-hud-mono text-center text-[11px] text-zinc-400">
                  {cardDlc ? "Total na DLC" : "Total no jogo"}: {formatDurationCompact(entry.totalMinutes)} →{" "}
                  <span className="text-white">{formatDurationCompact(entry.totalMinutes + durationMinutes)}</span>
                </p>

                {isPausedResume && savedCheckpoint && (
                  <p className="text-xs italic text-zinc-300">
                    <span className="font-hud-mono not-italic text-[#FBBF24]">Onde você parou: </span>
                    “{savedCheckpoint}”
                  </p>
                )}

                <div className={`hud-cut-sm px-3 py-2.5 ${isPausedResume ? "bg-[#FBBF24]/10" : "bg-[#34D399]/10"}`}>
                  <div className={`font-hud-mono flex items-center justify-between text-[11px] ${cor}`}>
                    <label htmlFor="checkpoint-note-input" className="flex items-center gap-1.5">
                      <Ps2MemoryCardIcon className="h-4 w-4 shrink-0" />
                      SLOT #{String(slot).padStart(2, "0")} · Onde você parou? (opcional)
                    </label>
                    <span
                      data-testid="checkpoint-counter"
                      className={checkpointNote.length >= MAX_CHECKPOINT_LENGTH ? "text-amber-300" : "text-zinc-400"}
                    >
                      {checkpointNote.length}/{MAX_CHECKPOINT_LENGTH}
                    </span>
                  </div>
                  <textarea
                    id="checkpoint-note-input"
                    rows={3}
                    maxLength={MAX_CHECKPOINT_LENGTH}
                    value={checkpointNote}
                    onChange={(e) => setCheckpointNote(e.target.value.slice(0, MAX_CHECKPOINT_LENGTH))}
                    placeholder="Ex: Cheguei ao Ato II e desbloqueei o santuário..."
                    className="mt-1.5 w-full resize-none bg-transparent text-xs italic text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                  />
                </div>

                {errorMessage && (
                  <p role="alert" className="text-xs text-rose-300">
                    {errorMessage}
                  </p>
                )}

                <div className="flex items-center justify-end gap-4">
                  <Dialog.Close className="text-xs text-zinc-300 underline-offset-4 hover:text-white hover:underline">
                    Cancelar
                  </Dialog.Close>
                  <button
                    type="submit"
                    disabled={logSessionMutation.isPending || isCompletedEntry || (needsPlatform && !platform)}
                    className={`hud-cut-sm px-4 py-2 text-xs font-semibold text-[#06110C] transition-[filter] hover:brightness-110 disabled:opacity-50 ${
                      isPausedResume ? "bg-[#FBBF24]" : "bg-[#34D399]"
                    }`}
                  >
                    {logSessionMutation.isPending ? "Salvando..." : `Salvar ${formatDurationCompact(durationMinutes)}`}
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
