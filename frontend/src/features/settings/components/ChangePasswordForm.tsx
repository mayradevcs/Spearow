import { useState, type FormEvent } from "react";
import { useAccountMutations } from "../api/accountApi";
import {
  FeedbackMessage,
  TextField,
  primaryButtonClass,
  useSubmit,
} from "./fields";

export function ChangePasswordForm() {
  const { changePassword } = useAccountMutations();
  const { isSubmitting, feedback, setFeedback, submit } = useSubmit();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (newPassword !== confirmation) {
      setFeedback({ kind: "error", message: "As senhas novas não coincidem." });
      return;
    }
    void submit(async () => {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
      return "Senha alterada. Os outros dispositivos foram desconectados.";
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <TextField
        label="Senha atual"
        type="password"
        autoComplete="current-password"
        value={currentPassword}
        onChange={setCurrentPassword}
      />
      <TextField
        label="Nova senha (mínimo 8 caracteres)"
        type="password"
        autoComplete="new-password"
        minLength={8}
        value={newPassword}
        onChange={setNewPassword}
      />
      <TextField
        label="Repita a nova senha"
        type="password"
        autoComplete="new-password"
        minLength={8}
        value={confirmation}
        onChange={setConfirmation}
      />
      <button
        type="submit"
        disabled={isSubmitting}
        className={primaryButtonClass}
      >
        Alterar senha
      </button>
      <FeedbackMessage feedback={feedback} />
    </form>
  );
}
