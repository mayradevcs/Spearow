import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { AlertCircle, CheckCircle2, Loader2, MailWarning } from "lucide-react";
import { useAuth } from "../../../app/AuthContext";
import { ApiError } from "../../../shared/api/apiClient";

interface LoginFormProps {
  onSuccess?: () => void;
  onSwitchToRegister?: () => void;
  justConfirmed?: boolean;
}

export function LoginForm({
  onSuccess,
  onSwitchToRegister,
  justConfirmed = false,
}: LoginFormProps) {
  const { login, closeAuthModal } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  // Senha conferida: falta o código das duas etapas.
  const [askingCode, setAskingCode] = useState(false);
  const [usingRecovery, setUsingRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [errorState, setErrorState] = useState<{
    kind: "unconfirmed" | "error";
    message: string;
  } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorState(null);
    setSubmitting(true);

    try {
      await login({
        email: email.trim(),
        password,
        twoFactorCode: askingCode ? code.trim() : undefined,
      });
      onSuccess?.();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 428) {
          setAskingCode(true);
        } else if (err.status === 422) {
          setErrorState({ kind: "error", message: "Código inválido." });
        } else if (err.status === 403) {
          setErrorState({
            kind: "unconfirmed",
            message:
              "Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada e clique no link de confirmação antes de entrar.",
          });
        } else if (err.status === 401) {
          setErrorState({
            kind: "error",
            message: "E-mail ou senha inválidos.",
          });
        } else if (err.status === 423) {
          setErrorState({
            kind: "error",
            message: "Sua conta está bloqueada pela moderação.",
          });
        } else if (err.status === 429) {
          setErrorState({
            kind: "error",
            message:
              "Muitas tentativas de login. Aguarde alguns instantes antes de tentar novamente.",
          });
        } else {
          setErrorState({
            kind: "error",
            message: err.message || "Não foi possível entrar agora.",
          });
        }
      } else {
        setErrorState({
          kind: "error",
          message: "Erro de conexão ao tentar entrar.",
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resetCode = (recovery: boolean) => {
    setUsingRecovery(recovery);
    setCode("");
    setErrorState(null);
  };

  const submitButton = (
    <button
      type="submit"
      disabled={submitting}
      className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#38BDF8]/30 hud-glow-cyan disabled:cursor-not-allowed disabled:opacity-60"
    >
      {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
      {submitting ? "Entrando..." : "Entrar"}
    </button>
  );

  const errorAlert = errorState?.kind === "error" && (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-3 text-sm text-rose-200"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
      <span>{errorState.message}</span>
    </div>
  );

  const secondaryLinkClass =
    "text-xs text-zinc-400 underline underline-offset-4 hover:text-zinc-200";

  if (askingCode) {
    return (
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-zinc-400">
          {usingRecovery
            ? "Digite um dos códigos que você guardou."
            : "Digite o código do seu aplicativo autenticador."}
        </p>
        {errorAlert}
        <div className="space-y-1.5">
          <label
            htmlFor="login-code"
            className="font-hud-mono block text-[11px] font-medium uppercase tracking-wider text-zinc-400"
          >
            {usingRecovery ? "Código de recuperação" : "Código de 6 dígitos"}
          </label>
          <input
            // A chave recria o campo na troca, para o foco voltar a ele.
            key={usingRecovery ? "recovery" : "app"}
            id="login-code"
            autoFocus
            required
            inputMode={usingRecovery ? "text" : "numeric"}
            autoComplete="one-time-code"
            maxLength={usingRecovery ? 32 : 6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-zinc-100 focus:border-[#38BDF8]/60 focus:outline-none"
          />
        </div>
        {submitButton}
        <div className="flex flex-wrap justify-between gap-3">
          <button type="button" className={secondaryLinkClass} onClick={() => resetCode(!usingRecovery)}>
            {usingRecovery ? "Usar o aplicativo" : "Sem o celular? Usar código de recuperação"}
          </button>
          <button
            type="button"
            className={secondaryLinkClass}
            onClick={() => {
              setAskingCode(false);
              resetCode(false);
            }}
          >
            Voltar
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {justConfirmed && !errorState && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            E-mail confirmado com sucesso! Agora você pode entrar na sua conta.
          </span>
        </div>
      )}

      {errorState?.kind === "unconfirmed" && (
        <div
          role="alert"
          className="space-y-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-3 text-sm text-amber-200"
        >
          <div className="flex items-start gap-2.5">
            <MailWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div className="space-y-1">
              <p className="font-medium text-amber-100">
                E-mail ainda não confirmado
              </p>
              <p className="text-xs leading-relaxed text-amber-200/90">
                {errorState.message}
              </p>
            </div>
          </div>
          <div className="pl-6">
            <Link
              to="/confirm-email"
              onClick={closeAuthModal}
              className="text-xs font-medium text-amber-300 underline underline-offset-4 hover:text-amber-200"
            >
              Já tenho um token de confirmação
            </Link>
          </div>
        </div>
      )}

      {errorAlert}

      <div className="space-y-1.5">
        <label
          htmlFor="login-email"
          className="font-hud-mono block text-[11px] font-medium uppercase tracking-wider text-zinc-400"
        >
          E-mail
        </label>
        <input
          id="login-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="voce@exemplo.com"
          className="w-full rounded-xl border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="login-password"
          className="font-hud-mono block text-[11px] font-medium uppercase tracking-wider text-zinc-400"
        >
          Senha
        </label>
        <input
          id="login-password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          className="w-full rounded-xl border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
        />
        <Link
          to="/esqueci-senha"
          onClick={closeAuthModal}
          className="block text-right text-xs text-zinc-400 underline underline-offset-4 hover:text-zinc-200"
        >
          Esqueci minha senha
        </Link>
      </div>

      {submitButton}

      {onSwitchToRegister && (
        <p className="text-center text-xs text-zinc-400">
          Ainda não tem conta?{" "}
          <button
            type="button"
            onClick={onSwitchToRegister}
            className="font-medium text-[#38BDF8] hover:text-sky-300 underline underline-offset-4"
          >
            Criar conta
          </button>
        </p>
      )}
    </form>
  );
}
