import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArchiveX,
  Bookmark,
  Check,
  ChevronDown,
  Gamepad2,
  PauseCircle,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import type { ShelfStatusSlug } from "../../../shared/api/types";

export interface ShelfStatusMeta {
  slug: ShelfStatusSlug;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
  dotClass: string;
  triggerClass: string;
  iconWrapClass: string;
  activeOptionClass: string;
}

export const SHELF_STATUS_ITEMS: ShelfStatusMeta[] = [
  {
    slug: "jogando-agora",
    label: "Jogando Agora",
    shortLabel: "Jogando",
    description: "Campanha ativa",
    icon: Gamepad2,
    dotClass: "bg-[#10B981]",
    triggerClass:
      "border-[#10B981]/35 bg-[#10B981]/[0.08] text-[#6EE7B7] hover:border-[#10B981]/60 hover:bg-[#10B981]/[0.14]",
    iconWrapClass: "bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30",
    activeOptionClass: "bg-[#10B981]/12 border-[#10B981]/35 text-white",
  },
  {
    slug: "pausados",
    label: "Pausado",
    shortLabel: "Pausado",
    description: "Pausa sem culpa com checkpoint",
    icon: PauseCircle,
    dotClass: "bg-[#F59E0B]",
    triggerClass:
      "border-[#F59E0B]/35 bg-[#F59E0B]/[0.08] text-[#FCD34D] hover:border-[#F59E0B]/60 hover:bg-[#F59E0B]/[0.14]",
    iconWrapClass: "bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/30",
    activeOptionClass: "bg-[#F59E0B]/12 border-[#F59E0B]/35 text-white",
  },
  {
    slug: "quero-jogar",
    label: "Quero Jogar",
    shortLabel: "Na fila",
    description: "Próximas campanhas",
    icon: Bookmark,
    dotClass: "bg-[#38BDF8]",
    triggerClass:
      "border-[#38BDF8]/35 bg-[#38BDF8]/[0.08] text-[#7DD3FC] hover:border-[#38BDF8]/60 hover:bg-[#38BDF8]/[0.14]",
    iconWrapClass: "bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/30",
    activeOptionClass: "bg-[#38BDF8]/12 border-[#38BDF8]/35 text-white",
  },
  {
    slug: "finalizados",
    label: "Zerado",
    shortLabel: "Zerado",
    description: "Já zerei este jogo",
    icon: Trophy,
    dotClass: "bg-[#8B5CF6]",
    triggerClass:
      "border-[#8B5CF6]/40 bg-[#8B5CF6]/[0.1] text-[#C4B5FD] hover:border-[#8B5CF6]/65 hover:bg-[#8B5CF6]/[0.16]",
    iconWrapClass: "bg-[#8B5CF6]/18 text-[#C4B5FD] border-[#8B5CF6]/35",
    activeOptionClass: "bg-[#8B5CF6]/15 border-[#8B5CF6]/40 text-white",
  },
  {
    slug: "abandonados",
    label: "Abandonado",
    shortLabel: "Abandonado",
    description: "Deixado de lado",
    icon: ArchiveX,
    dotClass: "bg-zinc-400",
    triggerClass:
      "border-white/[0.12] bg-white/[0.04] text-zinc-300 hover:border-white/25 hover:bg-white/[0.08]",
    iconWrapClass: "bg-white/[0.06] text-zinc-400 border-white/[0.1]",
    activeOptionClass: "bg-white/[0.08] border-white/[0.16] text-white",
  },
];

export function getShelfStatusMeta(status: ShelfStatusSlug): ShelfStatusMeta {
  return (
    SHELF_STATUS_ITEMS.find((item) => item.slug === status) ??
    SHELF_STATUS_ITEMS[0]!
  );
}

export interface ShelfStatusMenuProps {
  status: ShelfStatusSlug;
  onSelectStatus: (status: ShelfStatusSlug) => void;
  onOpenChange?: (open: boolean) => void;
  ariaLabel?: string;
  placement?: "up" | "down";
  compact?: boolean;
  align?: "left" | "right";
}

export function ShelfStatusMenu({
  status,
  onSelectStatus,
  onOpenChange,
  ariaLabel = "Alterar status",
  placement = "up",
  compact = false,
  align = "right",
}: ShelfStatusMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const current = getShelfStatusMeta(status);

  const setMenuOpen = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const positionClass =
    placement === "up"
      ? `bottom-full mb-2 ${align === "right" ? "right-0" : "left-0"}`
      : `top-full mt-2 ${align === "right" ? "right-0" : "left-0"}`;

  return (
    <div ref={rootRef} className="relative shrink-0">
      <motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => setMenuOpen(!open)}
        className={`inline-flex items-center justify-between gap-1 rounded-lg border font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/70 ${
          compact
            ? "max-w-full px-2 py-1.5 text-[11px]"
            : "min-w-[112px] px-2.5 py-2 text-xs"
        } ${current.triggerClass}`}
      >
        <span className="inline-flex items-center gap-1.5 truncate">
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${current.dotClass} ${
              status === "jogando-agora" ? "animate-pulse" : ""
            }`}
          />
          <span className="truncate font-semibold tracking-tight">
            {current.shortLabel}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-3.5 w-3.5 shrink-0 opacity-80 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            initial={{
              opacity: 0,
              y: placement === "up" ? 8 : -8,
              scale: 0.96,
            }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: placement === "up" ? 6 : -6,
              scale: 0.97,
            }}
            transition={{ type: "spring", stiffness: 460, damping: 32 }}
            className={`absolute ${positionClass} z-50 w-56 overflow-hidden rounded-xl border border-white/[0.12] bg-[#0B0E16]/96 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-xl`}
          >
            <div className="font-hud-mono px-2.5 pb-1.5 pt-1 text-[9px] font-semibold uppercase tracking-widest text-zinc-500">
              Mover status
            </div>
            <div className="space-y-0.5">
              {SHELF_STATUS_ITEMS.map((item) => {
                const Icon = item.icon;
                const isSelected = item.slug === status;
                return (
                  <button
                    key={item.slug}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      setMenuOpen(false);
                      if (
                        item.slug !== status ||
                        item.slug === "finalizados" ||
                        item.slug === "pausados"
                      ) {
                        onSelectStatus(item.slug);
                      }
                    }}
                    className={`group/opt flex w-full items-center gap-2.5 rounded-lg border px-2 py-2 text-left transition-all duration-150 ${
                      isSelected
                        ? item.activeOptionClass
                        : "border-transparent text-zinc-300 hover:border-white/[0.08] hover:bg-white/[0.05] hover:text-white"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-transform duration-150 group-hover/opt:scale-105 ${item.iconWrapClass}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold leading-tight">
                        {item.label}
                      </span>
                      <span className="block truncate text-[10px] text-zinc-400">
                        {item.description}
                      </span>
                    </span>
                    {isSelected && (
                      <Check
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0 text-white"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
