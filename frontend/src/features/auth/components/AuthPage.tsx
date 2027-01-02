import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useAuth } from "../../../app/AuthContext";
import { sanitizeReturnTo } from "../../../shared/lib/sanitizeReturnTo";
import { LoginForm } from "./LoginForm";
import { RegisterForm } from "./RegisterForm";
import { AuthTabs } from "./AuthTabs";
import { ROUTES } from "../../../app/routes/paths";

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

        <AuthTabs
          active={initialMode}
          layoutId="auth-page-tab"
          onSelect={(mode) => navigate(mode === "login" ? ROUTES.LOGIN : ROUTES.REGISTER)}
        />

        {isLogin ? (
          <LoginForm
            justConfirmed={justConfirmed}
            onSuccess={() => navigate(returnTo, { replace: true })}
            onSwitchToRegister={() => navigate(ROUTES.REGISTER)}
          />
        ) : (
          <RegisterForm onSwitchToLogin={() => navigate(ROUTES.LOGIN)} />
        )}
      </section>
    </div>
  );
}
