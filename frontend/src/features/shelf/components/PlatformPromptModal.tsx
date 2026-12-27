import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { buildRunPlatformOptions } from "../../../shared/constants/platforms";
import { PlatformChoice } from "../../../shared/ui/PlatformChoice";

export function PlatformPromptModal({
  entry,
  onChoose,
  onClose,
}: {
  entry: ShelfEntryDto;
  onChoose: (platform: string) => Promise<void>;
  onClose: () => void;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = async (platform: string) => {
    if (isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      await onChoose(platform);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar. Tente de novo.");
      setIsSaving(false);
    }
  };

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/80" />
        <Dialog.Content aria-describedby={undefined} className="fixed left-1/2 top-1/2 z-[60] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-xl border border-white/10 bg-[#111622] p-5 focus:outline-none">
          <Dialog.Title className="text-lg font-bold text-white">Em qual plataforma?</Dialog.Title>
          <p className="text-sm text-zinc-300">{entry.title}</p>
          <PlatformChoice
            options={buildRunPlatformOptions(
              entry.officialPlatforms?.length ? entry.officialPlatforms : entry.platforms
            )}
            value=""
            onChange={(platform) => void choose(platform)}
          />
          {error && (
            <p role="alert" className="text-xs text-rose-300">
              {error}
            </p>
          )}
          <Dialog.Close className="font-hud-mono text-xs text-zinc-400 hover:text-white">Cancelar</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
