import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import type { AvatarColor, PlayerSummaryDto } from "../shared/api/types";
import { getAvatarInitials, getFirstName } from "../shared/utils/formatters";

const AVATAR_GRADIENTS: Record<AvatarColor, string> = {
  violet: "from-violet-500 to-purple-700",
  fuchsia: "from-fuchsia-500 to-pink-700",
  indigo: "from-indigo-500 to-blue-700",
  emerald: "from-emerald-500 to-teal-700",
};

interface ShellProps {
  player: PlayerSummaryDto | null;
  children: ReactNode;
}

export function Shell({ player, children }: ShellProps) {
  const initials = getAvatarInitials(player?.displayName);
  const firstName = getFirstName(player?.displayName);
  const gradient = AVATAR_GRADIENTS[player?.avatarColor ?? "violet"];

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? "bg-violet-500/20 text-violet-300 border border-violet-500/30"
        : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"
    }`;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 font-bold tracking-tight text-lg">
            <span className="h-8 w-8 rounded-lg bg-gradient-to-br from-violet-500 via-fuchsia-500 to-emerald-400 flex items-center justify-center text-xs font-extrabold text-white shadow-sm">
              SP
            </span>
            <span>Spearow</span>
          </Link>

          <nav aria-label="Navegação principal" className="flex items-center gap-1 sm:gap-2">
            <NavLink to="/" end className={navLinkClass}>
              Início
            </NavLink>
            <NavLink to="/estante/jogando-agora" className={navLinkClass}>
              Estante
            </NavLink>
            <NavLink to="/catalogo" className={navLinkClass}>
              Catálogo
            </NavLink>
          </nav>

          <Link
            to="/perfil"
            className="flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/90 pl-1.5 pr-3 py-1 hover:border-violet-500/50 transition-colors"
          >
            <span
              className={`h-7 w-7 rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center text-xs font-bold text-white`}
            >
              {initials}
            </span>
            <span className="text-sm font-medium text-zinc-200">{firstName}</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
