import type { ReactNode } from "react";
import { Link, NavLink } from "react-router";
import { LogIn, LogOut, Search } from "lucide-react";
import type { AvatarColor, PlayerSummaryDto } from "../shared/api/types";
import { getAvatarInitials, getFirstName } from "../shared/lib/formatters";

const AVATAR_GRADIENTS: Record<AvatarColor, string> = {
  violet: "from-violet-500 to-purple-700",
  fuchsia: "from-fuchsia-500 to-pink-700",
  indigo: "from-indigo-500 to-blue-700",
  emerald: "from-emerald-500 to-teal-700",
};

interface ShellProps {
  player: PlayerSummaryDto | null;
  isAuthenticated?: boolean;
  onOpenLogin?: () => void;
  onLogout?: () => void | Promise<void>;
  onOpenCommandPalette?: () => void;
  children: ReactNode;
}

export function Shell({
  player,
  isAuthenticated = false,
  onOpenLogin,
  onLogout,
  onOpenCommandPalette,
  children,
}: ShellProps) {
  const initials = getAvatarInitials(player?.displayName);
  const firstName = getFirstName(player?.displayName);
  const gradient = AVATAR_GRADIENTS[player?.avatarColor ?? "violet"];

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? "bg-violet-500/20 text-violet-300 border border-violet-500/30"
        : "text-zinc-400 hover:text-zinc-100 hover:bg-[#13161D]"
    }`;

  return (
    <div className="min-h-screen bg-[#0B0D11] text-zinc-100 flex flex-col">
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#0B0D11]/90 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 font-bold tracking-tight text-lg"
          >
            <span className="h-8 w-8 rounded-lg bg-gradient-to-br from-violet-500 via-fuchsia-500 to-emerald-400 flex items-center justify-center text-xs font-extrabold text-white shadow-sm">
              SP
            </span>
            <span>Spearow</span>
          </Link>

          <nav
            aria-label="Navegação principal"
            className="flex items-center gap-1 sm:gap-2"
          >
            <NavLink to="/" end className={navLinkClass}>
              Início
            </NavLink>
            <NavLink to="/estante/jogando-agora" className={navLinkClass}>
              Estante
            </NavLink>
            <NavLink to="/catalogo" className={navLinkClass}>
              Catálogo
            </NavLink>
            <NavLink to="/feed" className={navLinkClass}>
              Feed
            </NavLink>
          </nav>

          <div className="flex items-center gap-2">
            {onOpenCommandPalette && (
              <button
                type="button"
                onClick={onOpenCommandPalette}
                aria-label="Abrir busca rápida"
                className="hidden sm:inline-flex items-center gap-2 rounded-full border border-white/[0.07] bg-[#13161D] px-3 py-1.5 text-xs text-zinc-400 transition-colors hover:border-violet-500/40 hover:text-zinc-200"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Buscar</span>
                <kbd className="rounded border border-white/10 bg-[#0B0D11] px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
                  Ctrl K
                </kbd>
              </button>
            )}
            {player && (
              <Link
                to="/perfil"
                className="flex items-center gap-2 rounded-full border border-white/[0.07] bg-[#13161D] pl-1.5 pr-3 py-1 hover:border-violet-500/50 transition-colors"
              >
                <span
                  className={`h-7 w-7 rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center text-xs font-bold text-white`}
                >
                  {initials}
                </span>
                <span className="text-sm font-medium text-zinc-200">
                  {firstName}
                </span>
              </Link>
            )}

            {isAuthenticated && onLogout && (
              <button
                type="button"
                onClick={() => void onLogout()}
                aria-label="Sair"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-[#13161D] px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-rose-500/40 hover:text-rose-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sair</span>
              </button>
            )}

            {!isAuthenticated &&
              (onOpenLogin ? (
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-[#13161D] px-3.5 py-1.5 text-xs font-semibold text-zinc-100 transition-colors hover:border-violet-500/50"
                >
                  <LogIn className="h-3.5 w-3.5 text-violet-400" />
                  <span>Entrar</span>
                </button>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-[#13161D] px-3.5 py-1.5 text-xs font-semibold text-zinc-100 transition-colors hover:border-violet-500/50"
                >
                  <LogIn className="h-3.5 w-3.5 text-violet-400" />
                  <span>Entrar</span>
                </Link>
              ))}
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6">
        {children}
      </main>
    </div>
  );
}
