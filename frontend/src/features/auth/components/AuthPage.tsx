import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { motion } from "motion/react";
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
      <section className="w-full rounded-2xl border border-white/10 bg-[#111622] p-6 shadow-2xl">
        <div className="mb-5">
          <p className="font-hud-mono text-[0.625rem] uppercase tracking-widest text-[#38BDF8]">
            [ ACESSO // SPEAROW HUD ]
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-100">
            {isLogin ? "Entrar no Spearow" : "Criar conta no Spearow"}
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            {isLogin
              ? "Continue seu diário de campanhas e acompanhe sua estante."
              : "Cadastre-se e confirme seu e-mail para começar a registrar sessões."}
          </p>
        </div>

        <div className="mb-5 grid grid-cols-2 rounded-xl border border-white/10 bg-[#0B0F17] p-1">
          <button
            type="button"
            onClick={() => navigate("/login")}
            className={`relative rounded-lg py-1.5 text-xs font-medium transition-colors ${
              isLogin
                ? "text-white"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {isLogin && (
              <motion.span
                layoutId="auth-page-tab"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/15"
              />
            )}
            <span className="relative z-10">Entrar</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/register")}
            className={`relative rounded-lg py-1.5 text-xs font-medium transition-colors ${
              !isLogin
                ? "text-white"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {!isLogin && (
              <motion.span
                layoutId="auth-page-tab"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/15"
              />
            )}
            <span className="relative z-10">Criar conta</span>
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
