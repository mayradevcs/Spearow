import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Loader2 } from "lucide-react";

export interface DeleteAccountDialogProps {
  username: string;
  onCancel: () => void;
  onDeleteAccount: (currentPassword: string) => Promise<void>;
  onDeleted: () => void;
}

export function DeleteAccountDialog({
  username,
  onCancel,
  onDeleteAccount,
  onDeleted,
}: DeleteAccountDialogProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [confirmInput, setConfirmInput] = useState("");
  const [password, setPassword] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isConfirmed =
    confirmInput.trim().toLowerCase() === username.toLowerCase() &&
    password.length > 0;

  const handleConfirmDelete = async () => {
    if (!isConfirmed) return;

    setDeleteError(null);
    setIsDeleting(true);
    try {
      await onDeleteAccount(password);
      onDeleted();
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Não foi possível excluir a conta. Tente novamente."
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog.Root open onOpenChange={(open) => !open && !isDeleting && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/85" />
        <Dialog.Content
          role="alertdialog"
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-[60] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-sm border border-rose-500/45 bg-[#0D1017] p-5 focus:outline-none"
        >
        {step === 1 ? (
          <>
            <div className="space-y-2">
              <p className="text-xs text-rose-300">Passo 1 de 2</p>
              <Dialog.Title
                className="text-xl font-bold text-zinc-100"
              >
                Tem certeza que deseja excluir sua conta?
              </Dialog.Title>
              <p className="text-xs leading-relaxed text-zinc-300">
                Ao continuar,{" "}
                <strong className="text-white">
                  todos os seus dados serão apagados para sempre
                </strong>
                :
              </p>
            </div>

            <ul className="space-y-1.5 rounded-sm border border-white/[0.08] bg-[#06070A] p-3 text-xs text-zinc-300">
              <li>• Seu perfil, e-mail e @{username}</li>
              <li>• Todos os jogos registrados na sua estante</li>
              <li>• Todas as suas sessões e notas de checkpoint</li>
              <li>• Suas conexões de amigos e histórico no site</li>
            </ul>

            <p className="text-xs font-semibold text-rose-200">
              Esta ação não tem reversão.
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onCancel}
                className="rounded-sm border border-white/[0.1] bg-[#0D1017] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-sm border border-rose-500/60 bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/30"
              >
                Continuar para confirmação final
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-2">
              <p className="text-xs text-rose-300">Passo 2 de 2</p>
              <Dialog.Title
                className="text-xl font-bold text-white"
              >
                Confirmar exclusão definitiva
              </Dialog.Title>
              <p className="text-xs leading-relaxed text-zinc-300">
                Após confirmar, sua conta, todos os jogos
                registrados e todas as sessões serão destruídos imediatamente e
                não poderão ser recuperados.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="confirm-delete-username"
                className="block text-xs text-zinc-400"
              >
                Digite <strong className="text-rose-200">{username}</strong>{" "}
                para confirmar:
              </label>
              <input
                id="confirm-delete-username"
                aria-label="Confirme seu username para excluir"
                type="text"
                value={confirmInput}
                onChange={(e) => setConfirmInput(e.target.value)}
                placeholder={username}
                disabled={isDeleting}
                className="w-full rounded-sm border border-rose-500/40 bg-[#06070A] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-rose-400 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="confirm-delete-password" className="block text-xs text-zinc-400">
                Confirme com sua senha
              </label>
              <input
                id="confirm-delete-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isDeleting}
                className="w-full rounded-sm border border-rose-500/40 bg-[#06070A] px-3 py-2 text-xs text-zinc-100 focus:border-rose-400 focus:outline-none"
              />
            </div>

            {deleteError && (
              <p
                role="alert"
                className="rounded-sm border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
              >
                {deleteError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setStep(1)}
                className="rounded-sm border border-white/[0.1] bg-[#0D1017] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:text-white disabled:opacity-50"
              >
                Voltar
              </button>
              <button
                type="button"
                disabled={isDeleting || !isConfirmed}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex items-center gap-1.5 rounded-sm border border-rose-500/70 bg-rose-600/80 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isDeleting && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>
                  {isDeleting
                    ? "Excluindo..."
                    : "Excluir permanentemente"}
                </span>
              </button>
            </div>
          </>
        )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
