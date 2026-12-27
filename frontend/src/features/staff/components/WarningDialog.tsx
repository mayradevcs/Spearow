import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as Dialog from "@radix-ui/react-dialog";
import { useAuth } from "../../../app/AuthContext";
import { QUERY_KEYS } from "../../../shared/api/queryKeys";
import type { WarningDto } from "../../../shared/api/types";
import { formatAccountDateTimePtBr } from "../../../shared/lib/formatters";

/** Advertência da moderação: aparece até a pessoa dizer que leu. */
export function WarningDialog({ warning }: { warning: WarningDto }) {
  const { apiClient } = useAuth();
  const queryClient = useQueryClient();
  const seen = useMutation({
    mutationFn: () => apiClient.post(`/api/me/warnings/${warning.id}/seen`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile }),
  });

  return (
    <Dialog.Root open>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80" />
        <Dialog.Content onEscapeKeyDown={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()} className="janela-ficha fixed left-1/2 top-[18vh] z-50 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 space-y-4 rounded-xl border border-white/10 bg-[#111622] p-6 focus:outline-none">
          <Dialog.Title className="border-l-4 border-amber-400 pl-3 text-xl font-bold text-white">Advertência da moderação</Dialog.Title>
          <Dialog.Description className="break-words text-sm text-zinc-200">{warning.reason}</Dialog.Description>
          <p className="font-hud-mono text-xs text-zinc-500">{formatAccountDateTimePtBr(warning.createdAtUtc)}</p>
          {seen.error && <p role="alert" className="text-sm text-rose-300">{seen.error.message}</p>}
          <div className="flex justify-end">
            <button type="button" disabled={seen.isPending} onClick={() => seen.mutate()} className="botao-principal font-hud-mono px-5 py-2 text-xs font-semibold text-[#C4B5FD] [--cor:#C4B5FD] disabled:opacity-40">
              Entendi
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
