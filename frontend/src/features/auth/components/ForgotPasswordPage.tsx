import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { forgotPasswordRequest, resetPasswordRequest } from "../api/authApi";
import { ROUTES } from "../../../app/routes/paths";

const inputClass =
  "block w-full rounded-xl border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-zinc-100 focus:border-[#38BDF8]/60 focus:outline-none";
const buttonClass =
  "w-full rounded-xl border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#38BDF8]/30 disabled:cursor-not-allowed disabled:opacity-50";

export function ForgotPasswordPage() {
  const [step, setStep] = useState<"email" | "code" | "done">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const run = async (event: FormEvent, action: () => Promise<void>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await action();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível continuar. Tente novamente."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-sm space-y-5 py-12">
      <h1 className="text-2xl font-bold text-zinc-100">Redefinir senha</h1>

      {step === "email" && (
        <form
          onSubmit={(event) =>
            void run(event, async () => {
              await forgotPasswordRequest(email.trim());
              setStep("code");
            })
          }
          className="space-y-4"
        >
          <label className="block space-y-1.5 text-xs text-zinc-400">
            <span>E-mail da conta</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputClass}
            />
          </label>
          <button type="submit" disabled={isSubmitting} className={buttonClass}>
            Enviar código
          </button>
        </form>
      )}

      {step === "code" && (
        <form
          onSubmit={(event) =>
            void run(event, async () => {
              await resetPasswordRequest({
                email: email.trim(),
                code,
                newPassword: password,
              });
              setStep("done");
            })
          }
          className="space-y-4"
        >
          <p className="text-sm text-zinc-400">
            Se houver uma conta com esse e-mail, enviamos um código de 6 dígitos
            válido por 15 minutos.
          </p>
          <label className="block space-y-1.5 text-xs text-zinc-400">
            <span>Código</span>
            <input
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, ""))
              }
              className={inputClass}
            />
          </label>
          <label className="block space-y-1.5 text-xs text-zinc-400">
            <span>Nova senha (mínimo 8 caracteres)</span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={inputClass}
            />
          </label>
          <button
            type="submit"
            disabled={isSubmitting || code.length !== 6}
            className={buttonClass}
          >
            Salvar nova senha
          </button>
          <button
            type="button"
            onClick={() => {
              setStep("email");
              setCode("");
              setError(null);
            }}
            className="text-xs text-zinc-400 underline underline-offset-4 hover:text-zinc-200"
          >
            Pedir outro código
          </button>
        </form>
      )}

      {step === "done" && (
        <p role="status" className="text-sm text-emerald-300">
          Senha alterada. Entre com a nova senha.
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      )}

      <Link
        to={ROUTES.LOGIN}
        className="block text-xs text-zinc-400 underline underline-offset-4 hover:text-zinc-200"
      >
        Voltar para o login
      </Link>
    </div>
  );
}
