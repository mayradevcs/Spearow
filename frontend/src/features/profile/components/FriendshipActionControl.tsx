import { useState } from "react";
import { Check, Clock, UserCheck, UserMinus, UserPlus, X } from "lucide-react";
import { useAuth } from "../../../app/AuthContext";
import type { FriendshipRelationStatus } from "../../../shared/api/types";
import { useProfileMutations } from "../api/profileApi";

export interface FriendshipActionControlProps {
  targetUserId: string;
  targetUsername: string;
  friendshipStatus: FriendshipRelationStatus;
  friendshipId: string | null;
  compact?: boolean;
}

export function FriendshipActionControl({
  targetUserId,
  targetUsername,
  friendshipStatus,
  friendshipId,
  compact = false,
}: FriendshipActionControlProps) {
  const { isAuthenticated, openAuthModal } = useAuth();
  const {
    sendFriendRequest,
    acceptFriendRequest,
    cancelOrDeclineFriendRequest,
    removeFriend,
  } = useProfileMutations();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runAction = async (fn: () => Promise<void>) => {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível atualizar amizade."
      );
    } finally {
      setBusy(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <button
        type="button"
        onClick={() => openAuthModal("login")}
        className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#7DD3FC] transition-colors hover:bg-[#38BDF8]/25 hover:text-white"
      >
        <UserPlus className="h-3.5 w-3.5 shrink-0" />
        <span>Adicionar amigo</span>
      </button>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1.5 md:items-end">
      {friendshipStatus === "None" && (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void runAction(() => sendFriendRequest(targetUserId, targetUsername))
          }
          className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#7DD3FC] transition-colors hover:bg-[#38BDF8]/25 hover:text-white disabled:opacity-50"
        >
          <UserPlus className="h-3.5 w-3.5 shrink-0" />
          <span>Adicionar amigo</span>
        </button>
      )}

      {friendshipStatus === "OutgoingPending" && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-white/[0.12] bg-[#111622] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
            <span>Pedido enviado</span>
          </span>
          {friendshipId && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void runAction(() =>
                  cancelOrDeclineFriendRequest(friendshipId, targetUsername)
                )
              }
              className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-white/[0.1] bg-[#0B0F17] px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-zinc-400 transition-colors hover:border-rose-500/45 hover:text-rose-200 disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5 shrink-0" />
              <span>Cancelar</span>
            </button>
          )}
        </div>
      )}

      {friendshipStatus === "IncomingPending" && friendshipId && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void runAction(() =>
                acceptFriendRequest(friendshipId, targetUsername)
              )
            }
            className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-[#10B981]/50 bg-[#10B981]/15 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#6EE7B7] transition-colors hover:bg-[#10B981]/25 disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span>Aceitar</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void runAction(() =>
                cancelOrDeclineFriendRequest(friendshipId, targetUsername)
              )
            }
            className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-white/[0.12] bg-[#111622] px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-zinc-300 transition-colors hover:border-rose-500/45 hover:text-rose-200 disabled:opacity-50"
          >
            <X className="h-3.5 w-3.5 shrink-0" />
            <span>Recusar</span>
          </button>
        </div>
      )}

      {friendshipStatus === "Accepted" && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-[#10B981]/40 bg-[#10B981]/12 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#6EE7B7]">
            <UserCheck className="h-3.5 w-3.5 shrink-0" />
            <span>Amigos</span>
          </span>
          {!compact && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void runAction(() => removeFriend(targetUserId, targetUsername))
              }
              className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-white/[0.1] bg-[#0B0F17] px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-zinc-400 transition-colors hover:border-rose-500/45 hover:text-rose-200 disabled:opacity-50"
            >
              <UserMinus className="h-3.5 w-3.5 shrink-0" />
              <span>Remover amizade</span>
            </button>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-[11px] text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}
