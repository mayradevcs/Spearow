import { useEffect, useState } from "react";
import {
  CalendarClock,
  ChevronDown,
  Settings,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import type { PlayerProfileDto } from "../../../shared/api/types";
import { formatAccountDateTimePtBr } from "../../../shared/lib/formatters";
import { ProfileDeleteAccountDialog } from "./ProfileDeleteAccountDialog";

export interface ProfileAccountDangerSectionProps {
  open: boolean;
  player: PlayerProfileDto;
  onDeleteAccount?: () => Promise<void>;
  onCloseModal: () => void;
}

export function ProfileAccountDangerSection({
  open,
  player,
  onDeleteAccount,
  onCloseModal,
}: ProfileAccountDangerSectionProps) {
  const [accountSectionOpen, setAccountSectionOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  useEffect(() => {
    if (open) {
      setAccountSectionOpen(false);
      setDeleteDialogOpen(false);
    }
  }, [open]);

  return (
    <>
      <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B0F17]/80">
        <button
          type="button"
          aria-expanded={accountSectionOpen}
          onClick={() => setAccountSectionOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.03]"
        >
          <span className="flex items-center gap-2.5">
            <Settings className="h-4 w-4 text-zinc-400" />
            <span>
              <span className="font-hud-mono block text-[11px] font-semibold uppercase tracking-wider text-zinc-100">
                Configurações da conta
              </span>
              <span className="block text-[10px] text-zinc-400">
                Histórico de acesso privado e exclusão definitiva da conta
              </span>
            </span>
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 ${
              accountSectionOpen ? "rotate-180 text-[#38BDF8]" : ""
            }`}
          />
        </button>

        {accountSectionOpen && (
          <div className="space-y-4 border-t border-white/[0.08] p-4">
            <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#111622] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-300">
                  <CalendarClock className="h-3.5 w-3.5 text-[#38BDF8]" />
                  <span>Informações privadas da conta</span>
                </span>
                <span className="font-hud-mono rounded-md border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 text-[9px] uppercase tracking-wider text-[#7DD3FC]">
                  Visível apenas para você
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-lg border border-white/[0.06] bg-[#0B0F17] px-3 py-2">
                  <span className="font-hud-mono block text-[9px] uppercase tracking-wider text-zinc-500">
                    E-mail da conta
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] font-medium text-zinc-200">
                    {player.email || "—"}
                  </span>
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-[#0B0F17] px-3 py-2">
                  <span className="font-hud-mono block text-[9px] uppercase tracking-wider text-zinc-500">
                    Conta criada em
                  </span>
                  <span
                    data-testid="account-created-at"
                    className="font-hud-mono mt-0.5 block text-[11px] font-medium tabular-nums text-zinc-200"
                  >
                    {formatAccountDateTimePtBr(player.createdAtUtc)}
                  </span>
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-[#0B0F17] px-3 py-2">
                  <span className="font-hud-mono block text-[9px] uppercase tracking-wider text-zinc-500">
                    Último acesso
                  </span>
                  <span
                    data-testid="account-last-login"
                    className="font-hud-mono mt-0.5 block text-[11px] font-medium tabular-nums text-zinc-200"
                  >
                    {formatAccountDateTimePtBr(player.lastLoginAtUtc)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 rounded-xl border border-rose-500/35 bg-rose-500/[0.06] p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-200">
                <ShieldAlert className="h-4 w-4 text-rose-400" />
                <span>Zona de perigo — Excluir conta</span>
              </div>
              <p className="text-[11px] leading-relaxed text-zinc-300">
                Ao excluir sua conta, você apaga{" "}
                <strong className="text-white">TUDO</strong> permanentemente:
                seu perfil, todos os jogos registrados na estante, todas as
                sessões, notas de checkpoint e amizades.{" "}
                <strong className="text-rose-200">
                  Esta operação não tem reversão.
                </strong>
              </p>
              <div className="pt-0.5">
                <button
                  type="button"
                  onClick={() => setDeleteDialogOpen(true)}
                  className="font-hud-mono inline-flex items-center gap-1.5 rounded-lg border border-rose-500/60 bg-rose-500/15 px-3 py-1.5 text-[11px] font-semibold text-rose-200 transition-colors hover:bg-rose-500/25 hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Excluir minha conta</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {deleteDialogOpen && (
        <ProfileDeleteAccountDialog
          username={player.username}
          onCancel={() => setDeleteDialogOpen(false)}
          onDeleteAccount={onDeleteAccount}
          onDeleted={() => {
            setDeleteDialogOpen(false);
            onCloseModal();
          }}
        />
      )}
    </>
  );
}
