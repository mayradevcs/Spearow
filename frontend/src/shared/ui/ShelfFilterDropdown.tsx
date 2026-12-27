import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, type LucideIcon } from "lucide-react";

export interface FilterOptionItem {
  value: string;
  label: string;
  count?: number;
  hint?: string;
}

export interface FilterOptionGroup {
  label: string;
  options: FilterOptionItem[];
}

export interface ShelfFilterDropdownProps {
  label: string;
  activeLabel: string;
  value: string;
  icon: LucideIcon;
  allLabel?: string;
  options?: FilterOptionItem[];
  groups?: FilterOptionGroup[];
  onChange: (value: string) => void;
  align?: "left" | "right";
  showAllOption?: boolean;
}

export function ShelfFilterDropdown({
  label,
  activeLabel,
  value,
  icon: Icon,
  allLabel = "Todos",
  options,
  groups,
  onChange,
  align = "left",
  showAllOption = true,
}: ShelfFilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const isFiltered = showAllOption && value !== "all";

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const effectiveGroups: FilterOptionGroup[] =
    groups ??
    (options
      ? [{ label, options }]
      : []);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60 ${
          isFiltered
            ? "border-[#38BDF8]/50 bg-[#38BDF8]/12 text-[#E0F2FE] shadow-[0_0_20px_-10px_rgba(56,189,248,0.65)]"
            : open
              ? "border-white/20 bg-[#161C2B] text-zinc-100"
              : "border-white/10 bg-[#0B0F17]/90 text-zinc-300 hover:border-white/20 hover:text-white"
        }`}
      >
        <Icon
          className={`h-3.5 w-3.5 shrink-0 ${
            isFiltered ? "text-[#38BDF8]" : "text-zinc-400"
          }`}
        />
        <span className="max-w-[136px] truncate">{activeLabel}</span>
        <ChevronDown
          aria-hidden="true"
          className={`h-3.5 w-3.5 shrink-0 text-zinc-500 transition-transform duration-200 ${
            open ? "rotate-180 text-zinc-200" : ""
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            role="listbox"
            aria-label={label}
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 460, damping: 32 }}
            className={`absolute top-full mt-2 ${
              align === "right" ? "right-0" : "left-0"
            } z-40 max-h-80 w-64 overflow-y-auto rounded-xl border border-white/10 bg-[#111622]/96 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.75)] backdrop-blur-xl [scrollbar-width:thin] [scrollbar-color:#1e293b_transparent]`}
          >
            {showAllOption && (
              <button
                type="button"
                role="option"
                aria-selected={value === "all"}
                onClick={() => {
                  onChange("all");
                  setOpen(false);
                }}
                className={`mb-1 flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                  value === "all"
                    ? "bg-[#38BDF8]/15 font-semibold text-white"
                    : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                <span>{allLabel}</span>
                {value === "all" && (
                  <Check className="h-3.5 w-3.5 text-[#38BDF8]" />
                )}
              </button>
            )}

            <div className="space-y-2">
              {effectiveGroups.map((group) => {
                if (group.options.length === 0) return null;
                return (
                  <div key={group.label}>
                    <div className="font-hud-mono px-2.5 pb-1 pt-1.5 text-[0.5625rem] font-semibold uppercase tracking-widest text-zinc-500">
                      {group.label}
                    </div>
                    <div className="space-y-0.5">
                      {group.options.map((opt) => {
                        const selected = value === opt.value;
                        const isEmpty = opt.count === 0;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            onClick={() => {
                              onChange(opt.value);
                              setOpen(false);
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                              selected
                                ? "bg-[#38BDF8]/15 font-semibold text-white"
                                : isEmpty
                                  ? "text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-300"
                                  : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
                            }`}
                          >
                            <span className="min-w-0 flex-1 truncate">
                              <span>{opt.label}</span>
                              {opt.hint && (
                                <span className="ml-1.5 text-[0.625rem] text-zinc-500">
                                  {opt.hint}
                                </span>
                              )}
                            </span>
                            <span className="inline-flex shrink-0 items-center gap-1.5">
                              {opt.count !== undefined && (
                                <span className="font-hud-mono rounded bg-white/[0.06] px-1.5 py-0.5 text-[0.625rem] tabular-nums text-zinc-400">
                                  {opt.count}
                                </span>
                              )}
                              {selected && (
                                <Check className="h-3.5 w-3.5 text-[#38BDF8]" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
