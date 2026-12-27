import { useState, type FormEvent } from "react";
import { formatAccountDateTimePtBr } from "../../../shared/lib/formatters";
import { useAccountMutations } from "../api/accountApi";
import {
  FeedbackMessage,
  TextField,
  primaryButtonClass,
  useSubmit,
} from "./fields";

interface ChangeUsernameFormProps {
  currentUsername: string;
  availableAtUtc?: string | null;
}

export function ChangeUsernameForm({
  currentUsername,
  availableAtUtc,
}: ChangeUsernameFormProps) {
  const { changeUsername } = useAccountMutations();
  const { isSubmitting, feedback, submit } = useSubmit();
  const [newUsername, setNewUsername] = useState("");
  const [password, setPassword] = useState("");
  const isLocked =
    !!availableAtUtc && new Date(availableAtUtc).getTime() > Date.now();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit(async () => {
      await changeUsername(newUsername.trim(), password);
      setNewUsername("");
      setPassword("");
      return "Username atualizado.";
    });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-400">
        Username atual:{" "}
        <span className="font-medium text-zinc-100">@{currentUsername}</span>
      </p>

      {isLocked ? (
        <p className="text-xs text-zinc-400">
          Você poderá trocar novamente em{" "}
          {formatAccountDateTimePtBr(availableAtUtc)}.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <TextField
            label="Novo username"
            autoComplete="off"
            minLength={3}
            maxLength={20}
            value={newUsername}
            onChange={(value) => setNewUsername(value.toLowerCase())}
          />
          <p className="text-xs text-zinc-400">
            3 a 20 caracteres: letras sem acento, números, ponto e hífen.
          </p>
          <TextField
            label="Senha atual para trocar o username"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
          />
          <p className="text-xs leading-relaxed text-amber-200">
            @{currentUsername} fica livre para outra pessoa usar, links antigos
            do seu perfil deixam de funcionar e a próxima troca só em 6 meses.
          </p>
          <button
            type="submit"
            disabled={isSubmitting}
            className={primaryButtonClass}
          >
            Trocar username
          </button>
        </form>
      )}

      <FeedbackMessage feedback={feedback} />
    </div>
  );
}
