import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Flag } from "lucide-react";
import { useAuth } from "../../../app/AuthContext";
import { useAutoDismiss } from "../../../shared/lib/useAutoDismiss";

const MAX_REASON = 300;

export function ReportPlayer({ username }: { username: string }) {
  const { apiClient } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const report = useMutation({
    mutationFn: () => apiClient.post(`/api/profile/${encodeURIComponent(username)}/report`, { reason }),
    onSuccess: () => {
      setOpen(false);
      setReason("");
    },
  });
  useAutoDismiss(report.isSuccess || report.isError, report.reset);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    report.mutate();
  };

  return (
    <div className="flex flex-col items-end gap-2 border-t border-white/[0.06] pt-4">
      {open ? (
        <form onSubmit={submit} className="w-full max-w-md space-y-2">
          <label className="block text-xs text-zinc-400">
            O que há de errado com este perfil? Só a equipe vê.
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={MAX_REASON} rows={3} required className="mt-1 w-full rounded-sm bg-white/[0.06] p-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#38BDF8]" />
          </label>
          <div className="font-hud-mono flex justify-end gap-4 text-xs">
            <button type="button" onClick={() => setOpen(false)} className="text-zinc-400 hover:text-white">Cancelar</button>
            <button type="submit" disabled={!reason.trim() || report.isPending} className="botao-principal px-4 py-2 font-semibold [--cor:#fda4af] disabled:opacity-40">Enviar denúncia</button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="font-hud-mono inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-rose-300">
          <Flag className="h-3.5 w-3.5" /> Denunciar
        </button>
      )}
      {report.isSuccess && <p role="status" className="text-xs text-emerald-300">Denúncia enviada.</p>}
      {report.isError && <p role="alert" className="text-xs text-rose-300">{report.error.message}</p>}
    </div>
  );
}
