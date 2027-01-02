import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { AlertCircle, Loader2, MailCheck } from "lucide-react";
import { ApiError } from "../../../shared/api/apiClient";
import { confirmEmailRequest } from "../api/authApi";
import { ROUTES } from "../../../app/routes/paths";

export function ConfirmEmailPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryToken = searchParams.get("token")?.trim() ?? "";

  const [manualToken, setManualToken] = useState(queryToken);
  const [status, setStatus] = useState<"confirming" | "error" | "missing">(
    queryToken ? "confirming" : "missing"
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const lastSubmittedTokenRef = useRef<string | null>(null);

  const submitToken = async (tokenToConfirm: string) => {
    const cleanToken = tokenToConfirm.trim();
    if (!cleanToken) {
      setStatus("missing");
      setErrorMessage("Informe o token de confirmação recebido por e-mail.");
      return;
    }

    setStatus("confirming");
    setErrorMessage(null);

    try {
      await confirmEmailRequest({ token: cleanToken });
      navigate(`${ROUTES.LOGIN}?confirmed=1`, { replace: true });
    } catch (err) {
      setStatus("error");
      if (err instanceof ApiError) {
        setErrorMessage(
          err.message || "Token de confirmação inválido ou expirado."
        );
      } else {
        setErrorMessage("Não foi possível confirmar o e-mail agora.");
      }
    }
  };

  useEffect(() => {
    if (!queryToken || lastSubmittedTokenRef.current === queryToken) {
      return;
    }
    lastSubmittedTokenRef.current = queryToken;
    void submitToken(queryToken);
  }, [queryToken]);

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitToken(manualToken);
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-md items-center py-8">
      <section className="w-full space-y-5 rounded-2xl border border-white/10 bg-[#111622] p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="rounded-xl border border-[#38BDF8]/35 bg-[#161C2B] p-2.5 text-[#38BDF8]">
            <MailCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-zinc-100">
              Confirmar e-mail
            </h1>
            <p className="mt-1 text-xs text-zinc-400">
              Validando o token enviado para a sua caixa de entrada.
            </p>
          </div>
        </div>

        {status === "confirming" && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-[#161C2B] px-4 py-3 text-sm text-zinc-300"
          >
            <Loader2 className="h-4 w-4 animate-spin text-violet-400" />
            <span>Confirmando seu e-mail...</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-3 text-sm text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        {status !== "confirming" && (
          <form onSubmit={handleManualSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="confirm-email-token"
                className="block text-xs font-medium uppercase tracking-wider text-zinc-400"
              >
                Token de confirmação
              </label>
              <input
                id="confirm-email-token"
                type="text"
                required
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="Cole o token recebido"
                className="w-full rounded-xl border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#38BDF8]/30"
            >
              Confirmar e-mail
            </button>
          </form>
        )}

        <div className="border-t border-white/[0.07] pt-3 text-center">
          <Link
            to={ROUTES.LOGIN}
            className="text-xs font-medium text-zinc-400 hover:text-zinc-200 underline underline-offset-4"
          >
            Voltar para o login
          </Link>
        </div>
      </section>
    </div>
  );
}
