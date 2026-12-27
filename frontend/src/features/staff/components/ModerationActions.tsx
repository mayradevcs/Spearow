import { useState, type CSSProperties, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Shield } from "lucide-react";
import { formatAccountDateTimePtBr } from "../../../shared/lib/formatters";
import { useModeration, type SanctionKind, type StaffPersonDetail } from "../api";
import { SANCTION_LABEL } from "../labels";

const ACTIONS: Record<SanctionKind, { label: string; effect: string }> = {
  Warning: { label: "Advertir", effect: "A pessoa vê o motivo uma vez, na próxima visita." },
  Silence: {
    label: "Silenciar",
    effect: "Some do feed dos amigos, não manda pedido de amizade e não muda nome, bio nem foto. O perfil mostra que foi silenciado.",
  },
  Block: { label: "Bloquear", effect: "Não consegue entrar até ser desbloqueada." },
  Ban: {
    label: "Banir",
    effect: "Apaga a conta, bloqueia o e-mail e o navegador, e o IP não cria conta nova por 30 dias.",
  },
};

const LIFT_LABEL: Partial<Record<SanctionKind, string>> = { Silence: "Tirar silêncio", Block: "Desbloquear" };

const BUTTON = "hud-cut-sm h-9 whitespace-nowrap px-2";
const FIELD = "w-full border-b border-white/[0.12] bg-transparent py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#8B5CF6] focus:outline-none";

/** Punir e desfazer, iguais no perfil e no painel. O servidor diz o que cada um pode. */
export function ModerationActions({ detail }: { detail: StaffPersonDetail }) {
  const { username, sanction: current } = detail.person;
  const { sanction, lift } = useModeration(username);
  const [kind, setKind] = useState<SanctionKind | null>(null);
  const [reason, setReason] = useState("");
  const [days, setDays] = useState(7);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");

  const liftLabel = detail.canLift && current ? LIFT_LABEL[current.kind] : undefined;
  if (!detail.canApply.length && !liftLabel && !detail.history.length) return null;

  const close = () => {
    setKind(null);
    setReason("");
    setPassword("");
    setConfirmation("");
    sanction.reset();
  };
  const banning = kind === "Ban";
  const ready = reason.trim() && (!banning || (password && confirmation.trim().toLowerCase() === username));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!kind || !ready) return;
    sanction.mutate(
      {
        kind,
        reason: reason.trim(),
        days: kind === "Silence" ? days : undefined,
        password: banning ? password : undefined,
        confirmUsername: banning ? confirmation.trim() : undefined,
      },
      { onSuccess: close }
    );
  };

  return (
    <div className="font-hud-mono space-y-2 text-xs">
      <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-zinc-400">
        <Shield className="h-3.5 w-3.5" /> Moderação
      </p>
      <div className="grid auto-cols-fr grid-flow-col gap-1 max-sm:grid-flow-row max-sm:grid-cols-2">
        {liftLabel && (
          <button
            type="button"
            disabled={lift.isPending}
            onClick={() => lift.mutate(undefined)}
            className={`${BUTTON} bg-emerald-400/15 text-emerald-300 hover:bg-emerald-400/30`}
          >
            {liftLabel}
          </button>
        )}
        {detail.canApply.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setKind(option)}
            className={`${BUTTON} ${option === "Ban" ? "bg-rose-500/15 text-rose-300 hover:bg-rose-500/35" : "bg-white/[0.06] text-zinc-200 hover:bg-white/[0.14]"}`}
          >
            {ACTIONS[option].label}
          </button>
        ))}
      </div>
      {lift.error && <p role="alert" className="text-rose-300">{lift.error.message}</p>}

      {detail.history.length > 0 && (
        <ul aria-label="Histórico de punições" className="max-h-28 space-y-1 overflow-y-auto text-zinc-400">
          {detail.history.map((item) => (
            <li key={item.id}>
              <span className="text-zinc-200">{SANCTION_LABEL[item.kind]}</span> · {item.reason} · @{item.actorUsername} ·{" "}
              {formatAccountDateTimePtBr(item.createdAtUtc)}
              {item.liftedByUsername && ` · retirada por @${item.liftedByUsername}`}
            </li>
          ))}
        </ul>
      )}

      <Dialog.Root open={!!kind} onOpenChange={(open) => !open && close()}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80" />
          <Dialog.Content aria-describedby={undefined} className="janela-ficha fixed left-1/2 top-[18vh] z-50 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-xl border border-white/10 bg-[#111622] p-6 font-sans focus:outline-none">
            {kind && (
              <form onSubmit={submit} className="space-y-4">
                <Dialog.Title className="text-xl font-bold text-white">{ACTIONS[kind].label} @{username}</Dialog.Title>
                <p className="text-sm text-zinc-400">{ACTIONS[kind].effect}</p>
                {kind === "Silence" && (
                  <div className="font-hud-mono flex gap-2">
                    {[1, 7, 30].map((option) => (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={option === days}
                        onClick={() => setDays(option)}
                        className={`hud-cut-sm h-8 px-4 text-xs ${option === days ? "bg-[#8B5CF6] text-white" : "bg-white/[0.06] text-zinc-400"}`}
                      >
                        {option === 1 ? "1 dia" : `${option} dias`}
                      </button>
                    ))}
                  </div>
                )}
                <textarea autoFocus rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Motivo" placeholder="Motivo (a pessoa vai ler)" className={FIELD} />
                {banning && (
                  <>
                    <input value={confirmation} onChange={(e) => setConfirmation(e.target.value)} aria-label="Confirmar username" placeholder={`Digite ${username} para confirmar`} className={FIELD} />
                    <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-label="Sua senha" placeholder="Sua senha" className={FIELD} />
                  </>
                )}
                {sanction.error && <p role="alert" className="text-sm text-rose-300">{sanction.error.message}</p>}
                <div className="flex justify-end gap-4">
                  <Dialog.Close className="font-hud-mono text-xs text-zinc-400 hover:text-white">Cancelar</Dialog.Close>
                  <button type="submit" disabled={!ready || sanction.isPending} style={{ "--cor": banning ? "#FDA4AF" : "#C4B5FD" } as CSSProperties} className="botao-principal font-hud-mono px-5 py-2 text-xs font-semibold disabled:opacity-40">
                    {ACTIONS[kind].label}
                  </button>
                </div>
              </form>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
