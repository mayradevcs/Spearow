import { useState, type FormEvent } from "react";
import { useAccountMutations } from "../api/accountApi";
import {
  FeedbackMessage,
  TextField,
  primaryButtonClass,
  useSubmit,
} from "./fields";

export function ChangeEmailForm({ currentEmail }: { currentEmail: string }) {
  const { requestEmailChange, confirmEmailChange } = useAccountMutations();
  const { isSubmitting, feedback, submit } = useSubmit();
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [code, setCode] = useState("");

  const handleRequest = (event: FormEvent) => {
    event.preventDefault();
    void submit(async () => {
      const email = newEmail.trim();
      await requestEmailChange(email, password);
      setPendingEmail(email);
      setPassword("");
      setCode("");
      return `Enviamos um código para ${email} e um aviso para o e-mail atual.`;
    });
  };

  const handleConfirm = (event: FormEvent) => {
    event.preventDefault();
    void submit(async () => {
      await confirmEmailChange(code);
      setPendingEmail(null);
      setNewEmail("");
      setCode("");
      return "E-mail atualizado.";
    });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-400">
        E-mail atual:{" "}
        <span className="font-medium text-zinc-100">{currentEmail || "—"}</span>
      </p>

      <form onSubmit={handleRequest} className="space-y-3">
        <TextField
          label="Novo e-mail"
          type="email"
          autoComplete="email"
          value={newEmail}
          onChange={setNewEmail}
        />
        <TextField
          label="Senha atual para trocar o e-mail"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
        />
        <button
          type="submit"
          disabled={isSubmitting}
          className={primaryButtonClass}
        >
          Enviar confirmação
        </button>
      </form>

      {pendingEmail && (
        <form onSubmit={handleConfirm} className="space-y-3">
          <TextField
            label="Código de 6 dígitos (vale 15 minutos)"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(value) => setCode(value.replace(/\D/g, ""))}
          />
          <button
            type="submit"
            disabled={isSubmitting || code.length !== 6}
            className={primaryButtonClass}
          >
            Salvar novo e-mail
          </button>
        </form>
      )}

      <FeedbackMessage feedback={feedback} />
    </div>
  );
}
