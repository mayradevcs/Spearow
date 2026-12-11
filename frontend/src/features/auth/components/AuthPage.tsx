import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useAuth } from "../../../app/AuthContext";
import { sanitizeReturnTo } from "../../../shared/lib/sanitizeReturnTo";
import { LoginForm } from "./LoginForm";
import { RegisterForm } from "./RegisterForm";

interface AuthPageProps {
  initialMode: "login" | "register";
}

export function AuthPage({ initialMode }: AuthPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();

  const returnTo = sanitizeReturnTo(searchParams.get("returnTo"), "/");
  const justConfirmed = searchParams.get("confirmed") === "1";

  useEffect(() => {
    if (isAuthenticated) {
      navigate(returnTo, { replace: true });
    }
  }, [isAuthenticated, navigate, returnTo]);

  const isLogin = initialMode === "login";

  return (
    <div className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-md items-center py-8">
      <section className="w-full rounded-2xl border border-white/[0.07] bg-[#13161D] p-6 shadow-2xl">
        <div className="mb-5">
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
            {isLogin ? "Entrar no Spearow" : "Criar conta no Spearow"}
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            {isLogin
              ? "Continue seu diário de campanhas e acompanhe sua estante."
              : "Cadastre-se e confirme seu e-mail para começar a registrar sessões."}
          </p>
        </div>

        <div className="mb-5 grid grid-cols-2 rounded-xl border border-white/[0.07] bg-[#0B0D11] p-1">
          <button
            type="button"
            onClick={() => navigate("/login")}
            className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
              isLogin
                ? "bg-[#13161D] text-zinc-100 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => navigate("/register")}
            className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
              !isLogin
                ? "bg-[#13161D] text-zinc-100 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Criar conta
          </button>
        </div>

        {isLogin ? (
          <LoginForm
            justConfirmed={justConfirmed}
            onSuccess={() => navigate(returnTo, { replace: true })}
            onSwitchToRegister={() => navigate("/register")}
          />
        ) : (
          <RegisterForm onSwitchToLogin={() => navigate("/login")} />
        )}
      </section>
    </div>
  );
}
