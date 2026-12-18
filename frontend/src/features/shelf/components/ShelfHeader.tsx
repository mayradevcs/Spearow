import { Link } from "react-router";
import { motion } from "motion/react";
import { Plus } from "lucide-react";
import { SHELF_TABS, type ShelfTabKey } from "../lib/shelfTabs";

export interface ShelfHeaderProps {
  activeTab: ShelfTabKey;
  showingAbandoned: boolean;
  tabCounts: Record<ShelfTabKey, number>;
  abandonedCount: number;
  onSelectTab: (tabKey: ShelfTabKey) => void;
  onToggleAbandoned: () => void;
  onOpenCommandPalette?: () => void;
}

export function ShelfHeader({
  activeTab,
  showingAbandoned,
  tabCounts,
  abandonedCount,
  onSelectTab,
  onToggleAbandoned,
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
            className="font-hud-mono inline-flex items-center gap-1.5 rounded-lg border border-[#8B5CF6]/60 bg-[#8B5CF6]/20 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#8B5CF6]/30"
          >
            <Plus className="h-3.5 w-3.5 text-[#C084FC]" />
            <span>Adicionar Jogo</span>
          </button>
        )}
      </div>

      <nav
        aria-label="Abas da estante"
        className="flex flex-wrap items-center gap-6 border-b border-white/10"
      >
        {SHELF_TABS.map((tab) => {
          const count = tabCounts[tab.key];
          const isActive = !showingAbandoned && tab.key === activeTab;

          return (
            <Link
              key={tab.key}
              to={`/estante/${tab.slug}`}
              aria-current={isActive ? "page" : undefined}
              onClick={() => onSelectTab(tab.key)}
              className={`font-hud-mono relative inline-flex items-center gap-1.5 pb-2.5 pt-1 text-xs font-medium uppercase tracking-wider transition-colors ${
                isActive ? "text-white" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <span>{tab.label}</span>
              <span className="tabular-nums text-slate-400">({count})</span>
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

        {abandonedCount > 0 && (
          <button
            type="button"
            onClick={onToggleAbandoned}
            className={`font-hud-mono relative inline-flex items-center gap-1.5 pb-2.5 pt-1 text-xs font-medium uppercase tracking-wider transition-colors ${
              showingAbandoned
                ? "text-white"
                : "text-slate-500 hover:text-slate-200"
            }`}
          >
            <span>Abandonados</span>
            <span className="tabular-nums text-slate-400">
              ({abandonedCount})
            </span>
            {showingAbandoned && (
              <motion.span
                layoutId="shelf-active-tab"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="absolute inset-x-0 -bottom-px h-[2px] bg-[#8B5CF6]"
              />
            )}
          </button>
        )}
      </nav>
    </header>
  );
}
