import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { AlertCircle, Loader2, MailCheck } from "lucide-react";
import { useAuth } from "../../../app/AuthContext";
import { ROUTES } from "../../../app/routes/paths";
import { ApiError } from "../../../shared/api/apiClient";

interface RegisterFormProps {
  onSwitchToLogin?: () => void;
}

export function RegisterForm({ onSwitchToLogin }: RegisterFormProps) {
  const { register, closeAuthModal } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const cleanEmail = email.trim();
      await register({
        displayName: displayName.trim(),
        username: username.trim(),
        email: cleanEmail,
        password,
      });
      setRegisteredEmail(cleanEmail);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          setErrorMessage(err.message || "E-mail ou username já cadastrado.");
        } else if (err.status === 429) {
          setErrorMessage(
            "Muitas tentativas de cadastro. Aguarde alguns instantes antes de tentar novamente."
          );
        } else {
          setErrorMessage(
            err.message || "Verifique os dados informados e tente novamente."
          );
        }
      } else {
        setErrorMessage("Erro de conexão ao tentar criar sua conta.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (registeredEmail) {
    return (
      <div
        role="status"
        className="space-y-4 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-4"
      >
        <div className="flex items-start gap-3">
          <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-zinc-100">
              Conta criada! Confirme seu e-mail
            </h3>
            <p className="text-xs leading-relaxed text-zinc-300">
              Enviamos um link de confirmação para{" "}
              <span className="font-medium text-white">{registeredEmail}</span>.
              Verifique sua caixa de entrada antes de fazer login.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {onSwitchToLogin ? (
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="rounded-lg border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#38BDF8]/30"
            >
              Ir para o login
            </button>
          ) : (
            <Link
              to={ROUTES.LOGIN}
              className="rounded-lg border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#38BDF8]/30"
            >
              Ir para o login
            </Link>
          )}
          <Link
            to={ROUTES.CONFIRM_EMAIL}
            onClick={closeAuthModal}
            className="rounded-lg border border-white/10 bg-[#161C2B] px-3.5 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-[#1b2234] hover:text-white"
          >
            Inserir token manualmente
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-3 text-sm text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="register-display-name"
            className="font-hud-mono block text-[0.6875rem] font-medium uppercase tracking-wider text-zinc-400"
          >
            Nome de exibição
          </label>
          <input
            id="register-display-name"
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Seu nome"
            className="w-full rounded-xl border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="register-username"
            className="font-hud-mono block text-[0.6875rem] font-medium uppercase tracking-wider text-zinc-400"
          >
            Username
          </label>
          <input
            id="register-username"
            type="text"
            required
            minLength={3}
            maxLength={20}
            aria-describedby="register-username-ajuda"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
            placeholder="seu.usuario"
            className="w-full rounded-xl border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
          />
          <p id="register-username-ajuda" className="text-[0.6875rem] leading-4 text-zinc-500">
            3 a 20: letras sem acento, números, ponto e hífen.
          </p>
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="register-email"
          className="block text-xs font-medium uppercase tracking-wider text-zinc-400"
        >
          E-mail
        </label>
        <input
          id="register-email"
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
          htmlFor="register-password"
          className="block text-xs font-medium uppercase tracking-wider text-zinc-400"
        >
          Senha
        </label>
        <input
          id="register-password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Mínimo 8 caracteres"
          className="w-full rounded-xl border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#38BDF8]/30 hud-glow-cyan disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        {submitting ? "Criando conta..." : "Criar conta"}
      </button>

      <p className="text-center text-[0.6875rem] text-zinc-400">
        Ao criar sua conta, você concorda com nossa{" "}
        <Link
          to={ROUTES.PRIVACY}
          onClick={closeAuthModal}
          className="font-medium text-[#38BDF8] underline underline-offset-4 hover:text-sky-300"
        >
          Política de Privacidade
        </Link>
        .
      </p>

      {onSwitchToLogin && (
        <p className="text-center text-xs text-zinc-400">
          Já possui conta?{" "}
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="font-medium text-[#38BDF8] hover:text-sky-300 underline underline-offset-4"
          >
            Entrar
          </button>
        </p>
      )}
    </form>
  );
}
