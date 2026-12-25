import { useAccountMutations } from "../api/accountApi";
import { FeedbackMessage, primaryButtonClass, useSubmit } from "./fields";

export function ExportDataButton({ username }: { username: string }) {
  const { exportData } = useAccountMutations();
  const { isSubmitting, feedback, submit } = useSubmit();

  const handleExport = () =>
    void submit(async () => {
      const data = await exportData();
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `spearow-${username}.json`;
      link.click();
      URL.revokeObjectURL(url);
      return "Download iniciado.";
    });

  return (
    <div className="space-y-3">
      <p className="text-xs leading-relaxed text-zinc-400">
        Um arquivo JSON com seu cadastro, privacidade, estante, sessões, notas
        de checkpoint, amizades e acessos. Senha e tokens não entram.
      </p>
      <button
        type="button"
        disabled={isSubmitting}
        onClick={handleExport}
        className={primaryButtonClass}
      >
        Baixar meus dados
      </button>
      <FeedbackMessage feedback={feedback} />
    </div>
  );
}
