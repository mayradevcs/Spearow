import { motion } from "motion/react";

const PROFILE_TABS = [
  { key: "geral", label: "Visão geral" },
  { key: "sessoes", label: "Sessões" },
] as const;

export type ProfileTabKey = (typeof PROFILE_TABS)[number]["key"];

export interface ProfileTabsNavProps {
  activeTab: string;
  sessionsCount: number;
  onSelectTab: (tab: ProfileTabKey) => void;
}

export function ProfileTabsNav({
  activeTab,
  sessionsCount,
  onSelectTab,
}: ProfileTabsNavProps) {
  const getTabCount = (key: ProfileTabKey) => {
    if (key === "sessoes") return sessionsCount;
    return null;
  };

  return (
    <nav
      aria-label="Abas do perfil"
      className="flex flex-wrap items-center gap-7 border-b border-white/10"
    >
      {PROFILE_TABS.map((tab) => {
        const isActive = activeTab === tab.key;
        const count = getTabCount(tab.key);
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onSelectTab(tab.key)}
            className={`font-hud-mono relative inline-flex items-center gap-1.5 pb-3 pt-1 text-xs font-medium uppercase tracking-wider transition-colors ${
              isActive ? "text-white" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <span>{tab.label}</span>
            {count !== null && count > 0 && (
              <span className="tabular-nums text-slate-400">({count})</span>
            )}
            {isActive && (
              <motion.span
                layoutId="profile-active-tab"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="absolute inset-x-0 -bottom-px h-[2px] bg-[#8B5CF6]"
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}
