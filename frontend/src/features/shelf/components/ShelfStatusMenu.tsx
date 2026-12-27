import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import type { ShelfStatusSlug } from "../../../shared/api/types";
import {
  SHELF_STATUS_ITEMS,
  getShelfStatusMeta,
  isStatusDisabledForUnreleased,
  SHELF_STATUS_TEXT_CLASS,
} from "../../../shared/constants/shelfStatus";

export interface ShelfStatusMenuProps {
  status: ShelfStatusSlug;
  isUnreleased?: boolean;
  onSelectStatus: (status: ShelfStatusSlug) => void;
}

export function ShelfStatusMenu({
  status,
  isUnreleased = false,
  onSelectStatus,
}: ShelfStatusMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const current = getShelfStatusMeta(status);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        aria-label="Alterar status"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => setOpen(!open)}
        className={`inline-flex max-w-full items-center justify-between gap-1 border px-2 py-1.5 text-[0.6875rem] font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/70 ${current.triggerClass} border-transparent! bg-transparent! hover:bg-white/[0.06]!`}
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
            aria-label="Alterar status"
            initial={{
              opacity: 0,
              y: -8,
              scale: 0.96,
            }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: -6,
              scale: 0.97,
            }}
            transition={{ type: "spring", stiffness: 460, damping: 32 }}
            className={`absolute left-0 top-full mt-2 z-50 hud-cut-sm w-48 bg-white/20 p-px`}
          >
            <div className="hud-cut-sm bg-[#0B0F17] py-1">
            <div className="font-hud-mono px-3 pb-1 pt-1.5 text-[0.5625rem] font-semibold uppercase tracking-widest text-zinc-500">
              Mover status
            </div>
            <div>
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
                      setOpen(false);
                      if (
                        item.slug !== status ||
                        item.slug === "finalizados" ||
                        item.slug === "pausados"
                      ) {
                        onSelectStatus(item.slug);
                      }
                    }}
                    className={`font-hud-mono flex w-full items-center gap-2.5 px-3 py-2 text-left text-[0.6875rem] uppercase tracking-wider transition-colors ${
                      isDisabled
                        ? "text-zinc-600 cursor-not-allowed"
                        : isSelected
                          ? "bg-white/[0.08] text-white"
                          : "text-zinc-300 hover:bg-white/[0.05] hover:text-white"
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${SHELF_STATUS_TEXT_CLASS[item.slug]}`} />
                    <span className="flex-1">{item.label}</span>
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
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
