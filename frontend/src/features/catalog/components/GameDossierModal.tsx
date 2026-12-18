import { Link } from "react-router";
import * as Dialog from "@radix-ui/react-dialog";
import { RotateCcw } from "lucide-react";
import type { CatalogGameDto, ShelfEntryDto } from "../../../shared/api/types";
import { AddToShelfForm } from "./AddToShelfForm";
import { GameDossierHeader } from "./GameDossierHeader";
import { GameDossierMeta } from "./GameDossierMeta";
import type { GameDossierAddPayload } from "../lib/dossierHelpers";
import { useGameDossierForm } from "./useGameDossierForm";

export interface GameDossierModalProps {
  game: CatalogGameDto | null;
  shelfEntry?: ShelfEntryDto;
  onClose: () => void;
  onAddToShelf: (payload: GameDossierAddPayload) => Promise<void>;
}

interface AlreadyOnShelfBannerProps {
  registeredPlatforms: string[];
  shelfLinkTo: string;
  onClose: () => void;
}

function AlreadyOnShelfBanner({
  registeredPlatforms,
  shelfLinkTo,
  onClose,
}: AlreadyOnShelfBannerProps) {
  return (
    <div className="pt-4 border-t border-white/[0.08] space-y-3">
      <div
        role="status"
        className="space-y-2 rounded-lg border-l-2 border-[#8B5CF6] bg-[#8B5CF6]/12 px-3.5 py-3 text-xs text-[#E9D5FF]"
      >
        <div className="font-hud-mono inline-flex items-center gap-1.5 font-semibold tracking-wider">
          <RotateCcw className="h-3.5 w-3.5 text-[#C084FC]" />
          <span>
            {registeredPlatforms.length > 0
              ? `JÁ NA ESTANTE // REGISTRADO EM: ${registeredPlatforms.join(", ")}`
              : "JÁ NA ESTANTE"}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-zinc-300">
          Este jogo já possui uma run registrada. Para editar ou registrar mais
          runs, acesse a estante.
        </p>
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-white/10 bg-[#161C2B] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-[#1b2234] hover:text-white transition-colors"
        >
          Fechar
        </button>
        <Link
          to={shelfLinkTo}
          onClick={onClose}
          className="hud-cut-sm font-hud-mono border border-[#8B5CF6]/60 bg-[#8B5CF6]/20 hover:bg-[#8B5CF6]/30 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#E9D5FF] transition-colors"
        >
          Ir para estante
        </Link>
      </div>
    </div>
  );
}

export function GameDossierModal({
  game,
  shelfEntry,
  onClose,
  onAddToShelf,
}: GameDossierModalProps) {
  const dossier = useGameDossierForm({
    game,
    shelfEntry,
    onAddToShelf,
    onClose,
  });

  if (!game) {
    return null;
  }

  return (
    <Dialog.Root
      open={Boolean(game)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100%-1.5rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-white/10 bg-[#111622] shadow-2xl focus:outline-none">
          <GameDossierHeader game={game} />

          <div className="flex-1 overflow-y-auto">
            <GameDossierMeta
            game={game}
            shelfEntry={shelfEntry}
            mainStoryLabel={dossier.mainStoryLabel}
            explorerLabel={dossier.explorerLabel}
            completionistLabel={dossier.completionistLabel}
            hasAnyDuration={dossier.hasAnyDuration}
          >
            {dossier.hasExistingRegistration ? (
              <AlreadyOnShelfBanner
                registeredPlatforms={dossier.registeredPlatforms}
                shelfLinkTo={dossier.shelfLinkTo}
                onClose={onClose}
              />
            ) : (
              <AddToShelfForm
                releaseYear={game.releaseYear}
                firstReleaseDate={game.firstReleaseDate}
                isUnreleased={Boolean(game.isUnreleased)}
                maxYear={dossier.maxYear}
                quickPlatformOptions={dossier.quickPlatformOptions}
                selectedPlatform={dossier.selectedPlatform}
                onSelectPlatform={dossier.setSelectedPlatform}
                selectedStatus={dossier.selectedStatus}
                onSelectStatus={dossier.setSelectedStatus}
                selectedCompletionYear={dossier.selectedCompletionYear}
                onSelectCompletionYear={dossier.setSelectedCompletionYear}
                selectedCompletionTier={dossier.selectedCompletionTier}
                onSelectCompletionTier={dossier.setSelectedCompletionTier}
                pauseCheckpoint={dossier.pauseCheckpoint}
                onChangePauseCheckpoint={dossier.setPauseCheckpoint}
                isSubmitting={dossier.isSubmitting}
                isPlatformInvalid={dossier.isPlatformInvalid}
                isYearValid={dossier.isYearValid}
                submitError={dossier.submitError}
                onSubmit={dossier.handleSubmit}
                onCancel={onClose}
              />
            )}
          </GameDossierMeta>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
