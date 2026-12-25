import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Loader2, RotateCcw, X } from "lucide-react";
import type { PlayerProfileDto } from "../../../shared/api/types";
import { useProfileEditForm } from "../hooks/useProfileEditForm";
import { ProfileAppearanceFields } from "./ProfileAppearanceFields";
import { ProfileIdentityFields } from "./ProfileIdentityFields";

export interface UpdateProfilePayload {
  displayName: string;
  bio: string;
  favoritePlatform: string;
  avatarUrl: string | null;
  ownedPlatforms?: string[];
}

export interface ProfileEditModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  player: PlayerProfileDto;
  onSave: (payload: UpdateProfilePayload) => Promise<void>;
  onSaved?: () => void;
}

export function ProfileEditModal({
  open,
  onOpenChange,
  player,
  onSave,
  onSaved,
}: ProfileEditModalProps) {
  const form = useProfileEditForm({
    open,
    player,
    onSave,
    onOpenChange,
    onSaved,
  });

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
                className="fixed inset-0 z-50 bg-black/80"
              />
            </Dialog.Overlay>

            <Dialog.Content asChild>
              <motion.div
                initial={{ opacity: 0, scale: 0.97, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: 12 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                className="fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100%-1.5rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-sm border border-white/10 bg-[#111622] shadow-2xl focus:outline-none"
              >
                <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#0B0F17]/90 px-6 py-4">
                  <div>
                    <Dialog.Title className="text-lg font-bold text-zinc-100">
                      Editar Perfil
                    </Dialog.Title>
                    <Dialog.Description className="sr-only">
                      Edite foto, nome, descrição e plataformas do seu perfil.
                    </Dialog.Description>
                  </div>

                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Fechar editor"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-white/[0.08] bg-[#111622] text-zinc-400 transition-colors hover:border-white/20 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>

                <form
                  onSubmit={(e) => void form.handleSubmit(e)}
                  className="flex flex-1 flex-col overflow-hidden"
                >
                  <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
                    {form.errorMessage && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-sm border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
                      >
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                        <span>{form.errorMessage}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                      <ProfileAppearanceFields
                        displayName={form.displayName}
                        avatarUrl={form.avatarUrl}
                        onChangeAvatarUrl={form.setAvatarUrl}
                        onError={form.setErrorMessage}
                      />

                      <ProfileIdentityFields
                        username={player.username}
                        displayName={form.displayName}
                        onChangeDisplayName={form.setDisplayName}
                        bio={form.bio}
                        onChangeBio={form.setBio}
                        favoritePlatform={form.favoritePlatform}
                        onChangeFavoritePlatform={form.setFavoritePlatform}
                        ownedPlatforms={form.ownedPlatforms}
                        onToggleOwnedPlatform={form.toggleOwnedPlatform}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-[#0B0F17]/95 px-6 py-4">
                    <div className="flex items-center gap-2">
                      {form.isDirty ? (
                        <>
                          <span className="h-2 w-2 rounded-full bg-amber-400" />
                          <span className="text-xs text-amber-300">
                            Alterações não salvas
                          </span>
                          <button
                            type="button"
                            onClick={form.resetFormFromPlayer}
                            className="ml-1 inline-flex items-center gap-1 rounded-sm border border-white/[0.08] px-2.5 py-1 text-xs text-zinc-400 hover:text-zinc-100"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Restaurar</span>
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-zinc-500">
                          Tudo salvo
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenChange(false)}
                        className="rounded-sm border border-white/[0.08] bg-[#111622] px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:text-white"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={form.isSaving}
                        className="inline-flex items-center gap-2 rounded-sm border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#38BDF8]/30 disabled:opacity-60"
                      >
                        {form.isSaving && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        <span>
                          {form.isSaving ? "Salvando..." : "Salvar alterações"}
                        </span>
                      </button>
                    </div>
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
