import { motion } from "motion/react";

export type AuthMode = "login" | "register";

const TABS: { mode: AuthMode; label: string }[] = [
  { mode: "login", label: "Entrar" },
  { mode: "register", label: "Criar conta" },
];

interface AuthTabsProps {
  active: AuthMode;
  layoutId: string;
  onSelect: (mode: AuthMode) => void;
}

export function AuthTabs({ active, layoutId, onSelect }: AuthTabsProps) {
  return (
    <div className="mb-5 grid grid-cols-2 rounded-xl border border-white/10 bg-[#0B0F17] p-1">
      {TABS.map(({ mode, label }) => (
        <button
          key={mode}
          type="button"
          onClick={() => onSelect(mode)}
          className={`relative rounded-lg py-1.5 text-xs font-medium transition-colors ${
            active === mode ? "text-white" : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          {active === mode && (
            <motion.span
              layoutId={layoutId}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="absolute inset-0 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/15"
            />
          )}
          <span className="relative z-10">{label}</span>
        </button>
      ))}
    </div>
  );
}
