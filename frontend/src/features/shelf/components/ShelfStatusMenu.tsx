import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import type { ShelfStatusSlug } from "../../../shared/api/types";
import {
  SHELF_STATUS_ITEMS,
  getShelfStatusMeta,
  isStatusDisabledForUnreleased,
} from "../../../shared/constants/shelfStatus";

export interface ShelfStatusMenuProps {
  status: ShelfStatusSlug;
  isUnreleased?: boolean;
  onSelectStatus: (status: ShelfStatusSlug) => void;
  onOpenChange?: (open: boolean) => void;
  ariaLabel?: string;
  placement?: "up" | "down";
  compact?: boolean;
  align?: "left" | "right";
}

export function ShelfStatusMenu({
  status,
  isUnreleased = false,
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
            className={`absolute ${positionClass} z-50 w-56 overflow-hidden rounded-xl border border-white/10 bg-[#111622]/96 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.75)] backdrop-blur-xl`}
          >
            <div className="font-hud-mono px-2.5 pb-1.5 pt-1 text-[9px] font-semibold uppercase tracking-widest text-zinc-500">
              Mover status
            </div>
            <div className="space-y-0.5">
              {SHELF_STATUS_ITEMS.map((item) => {
                const Icon = item.icon;
                const isSelected = item.slug === status;
                const isDisabled = isStatusDisabledForUnreleased(
                  item.slug,
                  isUnreleased
                );
                return (
                  <button
                    key={item.slug}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={isDisabled}
                    disabled={isDisabled}
                    onClick={() => {
                      if (isDisabled) return;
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
                      isDisabled
                        ? "border-transparent text-zinc-500 opacity-40 cursor-not-allowed"
                        : isSelected
                          ? item.activeOptionClass
                          : "border-transparent text-zinc-300 hover:border-white/[0.08] hover:bg-white/[0.05] hover:text-white"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-transform duration-150 ${
                        isDisabled ? "" : "group-hover/opt:scale-105"
                      } ${item.iconWrapClass}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold leading-tight">
                        {item.label}
                      </span>
                      <span className="block truncate text-[10px] text-zinc-400">
                        {isDisabled
                          ? "Disponível após o lançamento"
                          : item.description}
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
