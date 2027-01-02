import { Link } from "react-router";
import { motion } from "motion/react";
import { Plus } from "lucide-react";
import { SHELF_TABS, type ShelfTabKey } from "../lib/shelfTabs";
import { buildShelfPath } from "../../../app/routes/paths";

export interface ShelfHeaderProps {
  activeTab: ShelfTabKey;
  onOpenCommandPalette?: () => void;
}

export function ShelfHeader({
  activeTab,
  onOpenCommandPalette,
}: ShelfHeaderProps) {
  return (
    <header className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight text-zinc-100 sm:text-2xl">
          Minha Estante
        </h1>

        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="botao-principal font-hud-mono inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold [--cor:#a78bfa]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Adicionar Jogo</span>
          </button>
        )}
      </div>

      <nav
        aria-label="Abas da estante"
        className="flex flex-wrap items-center gap-6 border-b border-white/10"
      >
        {SHELF_TABS.map((tab) => {
          const isActive = tab.key === activeTab;

          return (
            <Link
              key={tab.key}
              to={buildShelfPath(tab.slug)}
              aria-current={isActive ? "page" : undefined}
              className={`font-hud-mono relative inline-flex items-center gap-1.5 pb-2.5 pt-1 text-xs font-medium uppercase tracking-wider transition-colors ${
                isActive ? "text-white" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <span>{tab.label}</span>
              {isActive && (
                <motion.span
                  layoutId="shelf-active-tab"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-x-0 -bottom-px h-[2px] bg-[#8B5CF6]"
                />
              )}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
