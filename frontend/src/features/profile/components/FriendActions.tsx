import { useState } from "react";
import { Check, UserPlus, X } from "lucide-react";
import type { FriendshipRelationStatus } from "../../../shared/api/types";

export interface FriendActionsProps {
  status: FriendshipRelationStatus;
  name: string;
  compact?: boolean;
  onAdd: () => Promise<void> | void;
  onAccept?: () => Promise<void> | void;
  onCancelOrDecline?: () => Promise<void> | void;
  onRemove?: () => Promise<void> | void;
}

const BASE = "inline-flex items-center gap-1.5 rounded-sm font-medium transition-colors disabled:opacity-50";
const PRIMARY = `${BASE} bg-[#38BDF8]/15 text-[#7DD3FC] hover:bg-[#38BDF8]/25`;
const NEUTRAL = `${BASE} bg-white/[0.06] text-slate-300 hover:bg-white/[0.1]`;
const DANGER = `${BASE} bg-rose-500/15 text-rose-200 hover:bg-rose-500/25`;

/** Botões de amizade: trava clique duplo, mostra erro e confirma antes de desfazer. */
export function FriendActions({
  status,
  name,
  compact = false,
  onAdd,
  onAccept,
  onCancelOrDecline,
  onRemove,
}: FriendActionsProps) {
  const [busy, setBusy] = useState(false);
  const [confirmingRemoval, setConfirmingRemoval] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const size = compact ? "px-2.5 py-1 text-[11px]" : "px-3.5 py-1.5 text-xs";

  const run = async (action: () => Promise<void> | void) => {
    setError(null);
    setBusy(true);
    try {
      await action();
      setConfirmingRemoval(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível atualizar a amizade.");
    } finally {
      setBusy(false);
    }
  };

  const button = (
    label: string,
    tone: string,
    onClick: () => void,
    ariaLabel?: string,
    icon?: React.ReactNode
  ) => (
    <button
      type="button"
      disabled={busy}
      aria-label={ariaLabel}
      onClick={onClick}
      className={`${tone} ${size}`}
    >
      {icon}
      {label && <span>{label}</span>}
    </button>
  );

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        {status === "None" &&
          button(
            compact ? "Adicionar" : "Adicionar amigo",
            PRIMARY,
            () => void run(onAdd),
            undefined,
            !compact && <UserPlus className="h-3.5 w-3.5" />
          )}

        {status === "IncomingPending" && (
          <>
            {onAccept &&
              button("Aceitar", PRIMARY, () => void run(onAccept), undefined, <Check className="h-3 w-3" />)}
            {onCancelOrDecline &&
              button("", NEUTRAL, () => void run(onCancelOrDecline), `Recusar pedido de ${name}`, <X className="h-3.5 w-3.5" />)}
          </>
        )}

        {status === "OutgoingPending" && (
          <>
            <span className="text-[11px] text-slate-400">Pedido enviado</span>
            {onCancelOrDecline &&
              button("", NEUTRAL, () => void run(onCancelOrDecline), `Cancelar pedido para ${name}`, <X className="h-3.5 w-3.5" />)}
          </>
        )}

        {status === "Accepted" &&
          (!onRemove ? (
            <span className="text-[11px] text-slate-400">Amigos</span>
          ) : confirmingRemoval ? (
            <>
              {button("Remover", DANGER, () => void run(onRemove), `Confirmar remoção de ${name}`)}
              {button("Manter", NEUTRAL, () => setConfirmingRemoval(false))}
            </>
          ) : (
            button(compact ? "Amigo" : "Remover amizade", NEUTRAL, () => setConfirmingRemoval(true))
          ))}
      </div>
      {error && (
        <p role="alert" className="text-[11px] text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}
