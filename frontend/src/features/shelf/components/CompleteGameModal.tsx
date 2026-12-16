import { useEffect, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import { Trophy, X } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import {
  buildCompletionYearOptions,
  buildPlatformOptions,
} from "../lib/completionOptions";

export interface CompleteGameModalProps {
  entry: ShelfEntryDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (
    entry: ShelfEntryDto,
    payload: { completionYear: number | null; platform: string }
  ) => Promise<void>;
}

export function CompleteGameModal({
  entry,
  open,
  onOpenChange,
  onConfirm,
}: CompleteGameModalProps) {
  const currentYear = new Date().getFullYear();
  const [completionYear, setCompletionYear] = useState<string>(
    String(currentYear)
  );
  const [platform, setPlatform] = useState<string>("PC");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !entry) return;
    const existingYear =
      entry.completionYear ?? entry.completion?.completionYear ?? null;
    setCompletionYear(
      existingYear !== null ? String(existingYear) : String(currentYear)
    );
    const options = buildPlatformOptions(
      entry.officialPlatforms,
      entry.platform
    );
    setPlatform(entry.playedPlatform?.trim() || entry.platform?.trim() || options[0] || "PC");
    setErrorMessage(null);
    setIsSubmitting(false);
  }, [open, entry, currentYear]);

  if (!entry) return null;

  const yearOptions = buildCompletionYearOptions(entry.releaseYear, currentYear);
  const platformOptions = buildPlatformOptions(
    entry.officialPlatforms,
    entry.platform
  );
  const isAlreadyCompleted = entry.status === "finalizados";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    const parsedYear =
      completionYear.trim() === "" ? null : Number(completionYear);

    try {
      await onConfirm(entry, {
        completionYear:
          parsedYear !== null && Number.isFinite(parsedYear) ? parsedYear : null,
        platform,
      });
      onOpenChange(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar a conclusão. Tente novamente."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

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
                className="hud-panel hud-brackets fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl shadow-2xl focus:outline-none"
              >
                <div className="relative overflow-hidden border-b border-white/[0.08] px-6 pb-4 pt-5">
                  {entry.coverUrl && (
                    <img
                      src={entry.coverUrl}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-10 left-0 h-44 w-full scale-125 object-cover blur-3xl opacity-20"
                    />
                  )}

                  <div className="relative flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      {entry.coverUrl ? (
                        <img
                          src={entry.coverUrl}
                          alt={entry.title}
                          className="h-16 w-11 shrink-0 rounded-lg border border-white/10 object-cover bg-[#06070A] shadow-md"
                        />
                      ) : (
                        <div className="font-pixel flex h-16 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#06070A] text-[9px] text-zinc-500">
                          CAPA
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#8B5CF6]">
                          <Trophy className="h-3 w-3" />
                          <span>[ DIÁRIO DE CONCLUSÃO // ZERADO ]</span>
                        </p>
                        <Dialog.Title className="font-pixel mt-0.5 truncate text-lg font-bold tracking-tight text-zinc-100">
                          {entry.title}
                        </Dialog.Title>
                        <Dialog.Description className="mt-0.5 text-xs text-zinc-400">
                          Apenas seu diário: informe o ano e a plataforma em que
                          você zerou.
                        </Dialog.Description>
                      </div>
                    </div>

                    <Dialog.Close
                      aria-label="Fechar modal"
                      className="rounded-lg border border-white/[0.08] bg-[#06070A]/90 p-1.5 text-zinc-400 transition-colors hover:text-zinc-100"
                    >
                      <X className="h-4 w-4" />
                    </Dialog.Close>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4 p-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <label className="space-y-1.5 block">
                      <span className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400">
                        Ano em que zerou
                      </span>
                      <select
                        aria-label="Ano em que zerou"
                        value={completionYear}
                        onChange={(e) => setCompletionYear(e.target.value)}
                        disabled={isSubmitting}
                        className="w-full rounded-xl border border-white/[0.1] bg-[#06070A] px-3 py-2.5 text-xs text-zinc-100 focus:border-[#8B5CF6]/70 focus:outline-none"
                      >
                        {yearOptions.map((year) => (
                          <option key={year} value={String(year)}>
                            {year}
                          </option>
                        ))}
                        <option value="">Não informar ano</option>
                      </select>
                    </label>

                    <label className="space-y-1.5 block">
                      <span className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400">
                        Plataforma em que zerou
                      </span>
                      <select
                        aria-label="Plataforma em que zerou"
                        value={platform}
                        onChange={(e) => setPlatform(e.target.value)}
                        disabled={isSubmitting}
                        className="w-full rounded-xl border border-white/[0.1] bg-[#06070A] px-3 py-2.5 text-xs text-zinc-100 focus:border-[#8B5CF6]/70 focus:outline-none"
                      >
                        {platformOptions.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {errorMessage && (
                    <p
                      role="alert"
                      className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
                    >
                      {errorMessage}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        className="rounded-xl border border-white/[0.08] bg-[#06070A] px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:text-zinc-100"
                      >
                        Cancelar
                      </button>
                    </Dialog.Close>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="font-hud-mono rounded-xl border border-[#8B5CF6]/60 bg-[#8B5CF6]/25 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#8B5CF6]/35 active:scale-[0.98] disabled:opacity-50"
                    >
                      {isSubmitting
                        ? "Salvando..."
                        : isAlreadyCompleted
                          ? "Atualizar conclusão"
                          : "Salvar como zerado"}
                    </button>
                  </div>
                </form>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
