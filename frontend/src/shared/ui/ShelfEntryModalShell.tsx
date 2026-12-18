import type { ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import type { ShelfEntryDto } from "../api/types";

export interface ShelfEntryModalShellProps {
  entry: ShelfEntryDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  badge: ReactNode;
  subtitle?: string;
  description: string;
  children: ReactNode;
}

export function ShelfEntryModalShell({
  entry,
  open,
  onOpenChange,
  badge,
  subtitle,
  description,
  children,
}: ShelfEntryModalShellProps) {
  if (!entry) return null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm"
              />
            </Dialog.Overlay>

            <Dialog.Content asChild>
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 10 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-white/10 bg-[#111622] shadow-2xl focus:outline-none"
              >
                <div className="relative overflow-hidden border-b border-white/[0.08] px-6 pb-4 pt-5">
                  {entry.coverUrl && (
                    <img
                      src={entry.coverUrl}
                      alt=""
                      aria-hidden="true"
                      data-testid="modal-ambient-glow"
                      className="pointer-events-none absolute -top-10 left-0 h-44 w-full scale-125 object-cover blur-3xl opacity-20"
                    />
                  )}

                  <div className="relative flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      {entry.coverUrl ? (
                        <img
                          src={entry.coverUrl}
                          alt={entry.title}
                          className="h-14 w-11 shrink-0 rounded-lg object-cover border border-white/15"
                        />
                      ) : (
                        <div className="h-14 w-11 shrink-0 rounded-lg border border-white/15 bg-[#0B0F17]" />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 mb-1">
                          {badge}
                        </div>
                        <Dialog.Title className="text-base font-bold text-white truncate">
                          {entry.title}
                        </Dialog.Title>
                        <p className="font-hud-mono text-xs text-zinc-400">
                          {subtitle ??
                            `${entry.playedPlatform ?? entry.platform}${
                              entry.releaseYear > 0 ? ` • ${entry.releaseYear}` : ""
                            }`}
                        </p>
                      </div>
                    </div>

                    <Dialog.Close asChild>
                      <button
                        type="button"
                        aria-label="Fechar modal"
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.08] hover:text-white transition-colors"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </Dialog.Close>
                  </div>

                  <Dialog.Description className="sr-only">
                    {description}
                  </Dialog.Description>
                </div>

                {children}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
