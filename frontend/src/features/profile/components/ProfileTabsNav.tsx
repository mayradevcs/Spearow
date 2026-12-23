import { Lock } from "lucide-react";
import { motion } from "motion/react";

const PROFILE_TABS = [
  { key: "geral", label: "Visão geral" },
  { key: "sessoes", label: "Sessões" },
  { key: "estante", label: "Estante" },
  { key: "amigos", label: "Amigos" },
] as const;

export type ProfileTabKey = (typeof PROFILE_TABS)[number]["key"];

export interface ProfileTabsNavProps {
  activeTab: string;
  sessionsCount: number;
  shelfCount?: number;
  friendsCount?: number;
  showShelfTab?: boolean;
  showFriendsTab?: boolean;
  isRestricted?: boolean;
  onSelectTab: (tab: ProfileTabKey) => void;
}

export function ProfileTabsNav({
  activeTab,
  sessionsCount,
  shelfCount = 0,
  friendsCount = 0,
  showShelfTab = false,
  showFriendsTab = false,
  isRestricted = false,
  onSelectTab,
}: ProfileTabsNavProps) {
  const visibleTabs = PROFILE_TABS.filter((tab) => {
    if (tab.key === "estante" && !showShelfTab) return false;
    if (tab.key === "amigos" && !showFriendsTab) return false;
    return true;
  });

  const getTabCount = (key: ProfileTabKey) => {
    if (
      isRestricted &&
      (key === "sessoes" || key === "estante" || key === "amigos")
    ) {
      return null;
    }
    if (key === "sessoes") return sessionsCount;
    if (key === "estante") return shelfCount;
    if (key === "amigos") return friendsCount;
    return null;
  };

  return (
    <nav
      aria-label="Abas do perfil"
      className="flex flex-wrap items-center gap-7 border-b border-white/10"
    >
      {visibleTabs.map((tab) => {
        const isActive = activeTab === tab.key;
        const count = getTabCount(tab.key);
        const isTabRestricted =
          isRestricted &&
          (tab.key === "sessoes" || tab.key === "estante" || tab.key === "amigos");
        const shouldShowCount = count !== null && count > 0;

        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onSelectTab(tab.key)}
            className={`font-hud-mono relative inline-flex items-center gap-1.5 pb-3 pt-1 text-xs font-medium uppercase tracking-wider transition-colors ${
              isActive ? "text-white" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {isTabRestricted && (
              <Lock className="h-3 w-3 shrink-0 text-slate-500" aria-hidden="true" />
            )}
            <span>{tab.label}</span>
            {shouldShowCount && (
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
