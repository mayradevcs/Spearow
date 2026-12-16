import type { ReactNode } from "react";
import { Link, NavLink } from "react-router";
import { LogIn, LogOut, Search, UserPlus } from "lucide-react";
import type { AvatarColor, PlayerSummaryDto } from "../shared/api/types";
import { getAvatarInitials } from "../shared/lib/formatters";
import spearowLogo from "../assets/spearow-logo.jpeg";

const AVATAR_GRADIENTS: Record<AvatarColor, string> = {
  violet: "from-[#8B5CF6] to-purple-700",
  fuchsia: "from-fuchsia-500 to-pink-700",
  indigo: "from-[#38BDF8] to-indigo-700",
  emerald: "from-[#10B981] to-teal-700",
  amber: "from-amber-500 to-orange-700",
  rose: "from-rose-500 to-pink-700",
};

interface ShellProps {
  player: PlayerSummaryDto | null;
  isAuthenticated?: boolean;
  onOpenLogin?: () => void;
  onOpenRegister?: () => void;
  onLogout?: () => void | Promise<void>;
  onOpenCommandPalette?: () => void;
  children: ReactNode;
}

export function Shell({
  player,
  isAuthenticated = false,
  onOpenLogin,
  onOpenRegister,
  onLogout,
  onOpenCommandPalette,
  children,
}: ShellProps) {
  const isLoggedIn = Boolean(isAuthenticated && player !== null);
  const initials = getAvatarInitials(player?.displayName);
  const gradient = AVATAR_GRADIENTS[player?.avatarColor ?? "violet"];

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-1.5 rounded-lg text-xs font-hud-mono uppercase tracking-wider transition-all ${
      isActive
        ? "bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/40 hud-glow-cyan"
        : "text-zinc-400 border border-transparent hover:text-zinc-100 hover:bg-[#0D1017] hover:border-white/[0.08]"
    }`;

  return (
    <div className="min-h-screen bg-[#06070A] hud-grid-bg text-zinc-100 flex flex-col">
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#06070A]/90 backdrop-blur-md">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12 h-20 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 group shrink-0">
            <img
              src={spearowLogo}
              alt="Spearow"
              className="h-12 sm:h-14 w-auto object-contain mix-blend-lighten brightness-110 contrast-150 select-none transition-opacity group-hover:opacity-90"
            />
            <span className="sr-only">Spearow</span>
          </Link>

          {isLoggedIn && player ? (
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
          ) : (
            <nav
              aria-label="Navegação da página inicial"
              className="hidden md:flex items-center gap-1 lg:gap-2"
            >
              <a
                href="/#comunidade"
                className="px-3.5 py-2 rounded-lg text-xs font-hud-mono uppercase tracking-wider text-zinc-400 border border-transparent transition-all hover:text-zinc-100 hover:bg-[#0D1017] hover:border-white/[0.08]"
              >
                Comunidade
              </a>
              <a
                href="/#simulador"
                className="px-3.5 py-2 rounded-lg text-xs font-hud-mono uppercase tracking-wider text-zinc-400 border border-transparent transition-all hover:text-zinc-100 hover:bg-[#0D1017] hover:border-white/[0.08]"
              >
                Simulador
              </a>
              <a
                href="/#pilares"
                className="px-3.5 py-2 rounded-lg text-xs font-hud-mono uppercase tracking-wider text-zinc-400 border border-transparent transition-all hover:text-zinc-100 hover:bg-[#0D1017] hover:border-white/[0.08]"
              >
                Recursos
              </a>
              <a
                href="/#feed-publico"
                className="px-3.5 py-2 rounded-lg text-xs font-hud-mono uppercase tracking-wider text-zinc-400 border border-transparent transition-all hover:text-zinc-100 hover:bg-[#0D1017] hover:border-white/[0.08]"
              >
                Atividade
              </a>
            </nav>
          )}

          <div className="flex items-center gap-2">
            {isLoggedIn && player ? (
              <>
                {onOpenCommandPalette && (
                  <button
                    type="button"
                    onClick={onOpenCommandPalette}
                    aria-label="Registrar Jogatina (Ctrl+K)"
                    className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-[#38BDF8]/30 bg-[#0D1017] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-all hover:border-[#38BDF8]/60 hover:text-white active:scale-[0.98]"
                  >
                    <Search className="h-3.5 w-3.5 text-[#38BDF8]" />
                    <span>Registrar Jogatina</span>
                    <kbd className="font-hud-mono rounded border border-white/10 bg-[#06070A] px-1.5 py-0.5 text-[10px] text-[#38BDF8]">
                      Ctrl+K
                    </kbd>
                  </button>
                )}

                <Link
                  to="/perfil"
                  className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#0D1017] pl-1.5 pr-3 py-1 hover:border-[#8B5CF6]/50 transition-colors"
                >
                  {player.avatarUrl ? (
                    <img
                      src={player.avatarUrl}
                      alt={player.displayName}
                      className="h-6 w-6 rounded-md object-cover border border-white/15"
                    />
                  ) : (
                    <span
                      className={`h-6 w-6 rounded-md bg-gradient-to-br ${gradient} flex items-center justify-center font-hud-mono text-[11px] font-bold text-white`}
                    >
                      {initials}
                    </span>
                  )}
                  <span className="font-hud-mono text-xs font-medium text-zinc-200">
                    @{player.username}
                  </span>
                </Link>

                {onLogout && (
                  <button
                    type="button"
                    onClick={() => void onLogout()}
                    aria-label="Sair"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0D1017] px-3 py-1.5 text-xs font-hud-mono text-zinc-300 transition-colors hover:border-rose-500/45 hover:text-rose-200 active:scale-[0.98]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">Sair</span>
                  </button>
                )}
              </>
            ) : (
              <>
                {onOpenLogin ? (
                  <button
                    type="button"
                    onClick={onOpenLogin}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0D1017] px-3.5 py-1.5 text-xs font-semibold text-zinc-100 transition-all hover:border-[#38BDF8]/50 hover:text-white active:scale-[0.98]"
                  >
                    <LogIn className="h-3.5 w-3.5 text-[#38BDF8]" />
                    <span>Entrar</span>
                  </button>
                ) : (
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0D1017] px-3.5 py-1.5 text-xs font-semibold text-zinc-100 transition-all hover:border-[#38BDF8]/50 hover:text-white"
                  >
                    <LogIn className="h-3.5 w-3.5 text-[#38BDF8]" />
                    <span>Entrar</span>
                  </Link>
                )}

                {onOpenRegister ? (
                  <button
                    type="button"
                    onClick={onOpenRegister}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-3.5 py-1.5 text-xs font-semibold text-[#38BDF8] transition-all hover:bg-[#38BDF8]/25 hover:text-white hud-glow-cyan active:scale-[0.98]"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Cadastre-se já</span>
                  </button>
                ) : (
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-3.5 py-1.5 text-xs font-semibold text-[#38BDF8] transition-all hover:bg-[#38BDF8]/25 hover:text-white hud-glow-cyan"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Cadastre-se já</span>
                  </Link>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[1440px] px-4 sm:px-8 lg:px-12 py-4 sm:py-6">
        {children}
      </main>

      <footer className="border-t border-white/[0.08] bg-[#06070A]/90">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 sm:px-8 lg:px-12 py-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300">
            <span className="font-pixel text-sm font-bold tracking-wide text-white">
              SPEAROW
            </span>
            <span className="text-zinc-600">—</span>
            <span className="text-zinc-400">Um site para gamers metódicos</span>
          </div>

          <div className="font-hud-mono flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400">
            <span>
              Criado por{" "}
              <strong className="font-semibold text-zinc-200">
                Mayra Pereira
              </strong>
            </span>
            <span className="text-zinc-700" aria-hidden="true">
              •
            </span>
            <span>
              © {new Date().getFullYear()} Spearow. Todos os direitos
              reservados.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
