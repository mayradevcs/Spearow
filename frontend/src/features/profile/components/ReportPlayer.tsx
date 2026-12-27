import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Flag } from "lucide-react";
import { useAuth } from "../../../app/AuthContext";
import { useAutoDismiss } from "../../../shared/lib/useAutoDismiss";

const MAX_DETAILS = 300;

const TOPICS = [
  ["Name", "Nome ofensivo"],
  ["Bio", "Bio ofensiva"],
  ["Photo", "Foto obscena"],
  ["Hate", "Racismo ou discurso de ódio"],
  ["Harassment", "Assédio ou ameaça"],
  ["Other", "Outro"],
] as const;
type Topic = (typeof TOPICS)[number][0];

export function ReportPlayer({ username }: { username: string }) {
  const { apiClient } = useAuth();
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [details, setDetails] = useState("");
  const report = useMutation({
    mutationFn: () => apiClient.post(`/api/profile/${encodeURIComponent(username)}/report`, { topic, details }),
    onSuccess: () => {
      setOpen(false);
      setTopic(null);
      setDetails("");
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
          <fieldset>
            <legend className="mb-2 text-xs text-zinc-400">O que há de errado com este perfil? Só a equipe vê.</legend>
            <div className="flex flex-wrap gap-2">
              {TOPICS.map(([id, label]) => (
                <button key={id} type="button" aria-pressed={id === topic} onClick={() => setTopic(id)} className={`hud-cut-sm h-8 px-3 text-xs ${id === topic ? "bg-[#8B5CF6] font-semibold text-white" : "bg-white/[0.05] text-zinc-400 hover:text-white"}`}>
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <textarea
            aria-label="Detalhes da denúncia"
            placeholder={topic === "Other" ? "Conte o que aconteceu" : "Quer contar mais? (opcional)"}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            maxLength={MAX_DETAILS}
            rows={3}
            className="w-full rounded-sm bg-white/[0.06] p-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#38BDF8]"
          />
          <div className="font-hud-mono flex justify-end gap-4 text-xs">
            <button type="button" onClick={() => setOpen(false)} className="text-zinc-400 hover:text-white">Cancelar</button>
            <button type="submit" disabled={!topic || (topic === "Other" && !details.trim()) || report.isPending} className="botao-principal px-4 py-2 font-semibold [--cor:#fda4af] disabled:opacity-40">Enviar denúncia</button>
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
