import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ChevronDown, LogOut, Settings, Shield, User } from "lucide-react";
import type { PlayerSummaryDto } from "../../shared/api/types";
import { getAvatarInitials } from "../../shared/lib/formatters";
import { ROUTES } from "../routes/paths";

interface UserMenuProps {
  player: PlayerSummaryDto;
  onLogout?: () => void | Promise<void>;
  showStaffPanel?: boolean;
}

const itemClass =
  "flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left font-hud-mono text-xs text-zinc-300 transition-colors hover:bg-white/[0.05] hover:text-white";

export function UserMenu({ player, onLogout, showStaffPanel }: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`@${player.username}`}
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-md border border-white/[0.08] bg-[#111622] py-1 pl-1.5 pr-2.5 transition-colors hover:border-[#8B5CF6]/45"
      >
        {player.avatarUrl ? (
          <img
            src={player.avatarUrl}
            alt=""
            className="h-6 w-6 rounded-md border border-white/15 object-cover"
          />
        ) : (
          <span className="flex h-6 w-6 items-center justify-center rounded-md border border-white/10 bg-[#172033] font-hud-mono text-[0.6875rem] font-bold text-[#7DD3FC]">
            {getAvatarInitials(player.displayName)}
          </span>
        )}
        <span className="font-hud-mono hidden text-xs font-medium text-zinc-200 sm:inline">
          @{player.username}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-zinc-400 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-1.5 w-48 rounded-md border border-white/10 bg-[#111622] py-1">
          <Link to={ROUTES.PROFILE} onClick={close} className={itemClass}>
            <User className="h-3.5 w-3.5" />
            Meu perfil
          </Link>
          {showStaffPanel && (
            <Link to={ROUTES.STAFF} onClick={close} className={itemClass}>
              <Shield className="h-3.5 w-3.5" />
              Painel
            </Link>
          )}
          <Link to={ROUTES.SETTINGS} onClick={close} className={itemClass}>
            <Settings className="h-3.5 w-3.5" />
            Configurações
          </Link>
          {onLogout && (
            <button
              type="button"
              onClick={() => {
                close();
                void onLogout();
              }}
              className={`${itemClass} border-t border-white/[0.08] hover:text-rose-200`}
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          )}
        </div>
      )}
    </div>
  );
}
