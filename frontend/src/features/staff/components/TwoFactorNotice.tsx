import { Link } from "react-router";
import { ROUTES } from "../../../app/routes/paths";

export function TwoFactorNotice() {
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <h1 className="text-2xl font-bold text-zinc-100">Painel</h1>
      <p className="text-sm text-zinc-400">
        Seu cargo exige a verificação em duas etapas. Ative para usar o painel.
      </p>
      <Link
        to={ROUTES.SETTINGS}
        className="inline-block text-sm font-semibold text-sky-300 underline underline-offset-4 hover:text-sky-200"
      >
        Ativar nas configurações
      </Link>
    </div>
  );
}
