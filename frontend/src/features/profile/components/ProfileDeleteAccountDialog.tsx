import { useState } from "react";
import { AlertTriangle, Loader2, ShieldAlert } from "lucide-react";

export interface ProfileDeleteAccountDialogProps {
  username: string;
  onCancel: () => void;
  onDeleteAccount?: () => Promise<void>;
  onDeleted: () => void;
}

export function ProfileDeleteAccountDialog({
  username,
  onCancel,
  onDeleteAccount,
  onDeleted,
}: ProfileDeleteAccountDialogProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [confirmInput, setConfirmInput] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isConfirmed =
    confirmInput.trim().toLowerCase() === username.toLowerCase();

  const handleConfirmDelete = async () => {
    if (!onDeleteAccount || !isConfirmed) return;

    setDeleteError(null);
    setIsDeleting(true);
    try {
      await onDeleteAccount();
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
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-account-alert-title"
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
    >
      <div className="hud-panel hud-brackets w-full max-w-md space-y-4 rounded-sm border border-rose-500/45 bg-[#090B10] p-5 shadow-2xl">
        {step === 1 ? (
          <>
            <div className="space-y-2">
              <p className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-rose-300">
                <AlertTriangle className="h-3 w-3" />
                <span>ALERTA 1 DE 2 // AÇÃO IRREVERSÍVEL</span>
              </p>
              <h3
                id="delete-account-alert-title"
                className="text-xl font-bold text-zinc-100"
              >
                Tem certeza que deseja excluir sua conta?
              </h3>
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

            <p className="rounded-sm border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200">
              Esta ação apaga TUDO e não tem reversão.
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
                className="font-hud-mono rounded-sm border border-rose-500/60 bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/30"
              >
                Continuar para confirmação final
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-2">
              <p className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-rose-200">
                <ShieldAlert className="h-3 w-3" />
                <span>ALERTA 2 DE 2 // CONFIRMAÇÃO FINAL</span>
              </p>
              <h3
                id="delete-account-alert-title"
                className="text-xl font-bold text-white"
              >
                Confirmar exclusão definitiva de TUDO
              </h3>
              <p className="text-xs leading-relaxed text-zinc-300">
                Último aviso: após confirmar, sua conta, todos os jogos
                registrados e todas as sessões serão destruídos imediatamente e
                não poderão ser recuperados.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="confirm-delete-username"
                className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400"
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
                className="font-hud-mono w-full rounded-sm border border-rose-500/40 bg-[#06070A] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-rose-400 focus:outline-none"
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
                disabled={isDeleting || !onDeleteAccount || !isConfirmed}
                onClick={() => void handleConfirmDelete()}
                className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-rose-500/70 bg-rose-600/80 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isDeleting && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>
                  {isDeleting
                    ? "Apagando tudo..."
                    : "Sim, apagar tudo permanentemente"}
                </span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
