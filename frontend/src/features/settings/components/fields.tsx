import { useState, type InputHTMLAttributes } from "react";
import { useAutoDismiss } from "../../../shared/lib/useAutoDismiss";

export const primaryButtonClass =
  "botao-principal px-4 py-2 text-xs font-semibold [--cor:#38bdf8] disabled:cursor-not-allowed disabled:opacity-50";

interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export function TextField({ label, onChange, ...input }: TextFieldProps) {
  return (
    <label className="block space-y-1.5 text-xs text-zinc-400">
      <span>{label}</span>
      <input
        required
        {...input}
        onChange={(event) => onChange(event.target.value)}
        className="block w-full rounded-sm border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-zinc-100 focus:border-[#38BDF8]/60 focus:outline-none"
      />
    </label>
  );
}

export interface Feedback {
  kind: "success" | "error";
  message: string;
}

/** Estado comum de envio: trava o botão e traduz a falha em mensagem. */
export function useSubmit() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  // Só o sucesso some sozinho; o erro fica até a próxima tentativa.
  useAutoDismiss(feedback?.kind === "success" ? feedback : null, () => setFeedback(null));

  const submit = async (action: () => Promise<string | void>) => {
    setFeedback(null);
    setIsSubmitting(true);
    try {
      const message = await action();
      if (message) setFeedback({ kind: "success", message });
    } catch (err) {
      setFeedback({
        kind: "error",
        // TypeError é o que o fetch lança quando a rede falha.
        message:
          err instanceof Error && !(err instanceof TypeError)
            ? err.message
            : "Não foi possível salvar. Tente novamente.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return { isSubmitting, feedback, setFeedback, submit };
}

export function FeedbackMessage({ feedback }: { feedback: Feedback | null }) {
  if (!feedback) return null;
  return (
    <p
      role={feedback.kind === "error" ? "alert" : "status"}
      className={`text-xs ${feedback.kind === "error" ? "text-rose-300" : "text-emerald-300"}`}
    >
      {feedback.message}
    </p>
  );
}
