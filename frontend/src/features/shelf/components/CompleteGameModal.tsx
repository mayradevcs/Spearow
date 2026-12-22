import { useEffect, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Trophy } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { buildRunPlatformOptions } from "../../../shared/constants/platforms";
import {
  buildCompletionYearOptions,
  getMinCompletionYear,
} from "../../../shared/lib/completionOptions";
import { ShelfEntryModalShell } from "../../../shared/ui/ShelfEntryModalShell";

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
    const options = buildRunPlatformOptions(
      entry.officialPlatforms?.length ? entry.officialPlatforms : entry.platforms,
      entry.playedPlatform ?? entry.platform
    );
    setPlatform(
      entry.playedPlatform?.trim() ||
        entry.platform?.trim() ||
        options[0] ||
        "PC"
    );
    setErrorMessage(null);
    setIsSubmitting(false);
  }, [open, entry, currentYear]);

  if (!entry) return null;

  const minYear = getMinCompletionYear(entry.releaseYear, currentYear);
  const yearOptions = buildCompletionYearOptions(entry.releaseYear, currentYear);
  const platformOptions = buildRunPlatformOptions(
    entry.officialPlatforms?.length ? entry.officialPlatforms : entry.platforms,
    entry.playedPlatform ?? entry.platform
  );
  const isAlreadyCompleted = entry.status === "finalizados";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    const parsedYear =
      completionYear.trim() === "" ? null : Number(completionYear);
    if (
      parsedYear === null ||
      !Number.isInteger(parsedYear) ||
      parsedYear < minYear ||
      parsedYear > currentYear
    ) {
      setErrorMessage(
        `Informe um ano válido entre ${minYear} e ${currentYear}.`
      );
      setIsSubmitting(false);
      return;
    }

    try {
      await onConfirm(entry, {
        completionYear: parsedYear,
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
    <ShelfEntryModalShell
      entry={entry}
      open={open}
      onOpenChange={onOpenChange}
      badge={
        <p className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#8B5CF6]">
          <Trophy className="h-3 w-3" />
          <span>[ DIÁRIO DE CONCLUSÃO // ZERADO ]</span>
        </p>
      }
      subtitle="Informe o ano e a plataforma em que você zerou."
      description="Apenas seu diário: informe o ano e a plataforma em que você zerou."
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-6">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400">
              Ano em que zerou
            </span>
            <select
              aria-label="Ano em que zerou"
              value={completionYear}
              onChange={(e) => setCompletionYear(e.target.value)}
              disabled={isSubmitting}
              required
              className="w-full rounded-xl border border-white/10 bg-[#0B0F17] px-3 py-2.5 text-xs text-zinc-100 focus:border-[#8B5CF6]/70 focus:outline-none"
            >
              {yearOptions.map((year) => (
                <option key={year} value={String(year)}>
                  {year}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400">
              Plataforma em que zerou
            </span>
            <select
              aria-label="Plataforma em que zerou"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              disabled={isSubmitting}
              className="w-full rounded-xl border border-white/10 bg-[#0B0F17] px-3 py-2.5 text-xs text-zinc-100 focus:border-[#8B5CF6]/70 focus:outline-none"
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
              className="rounded-xl border border-white/10 bg-[#161C2B] px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-[#1b2234] hover:text-zinc-100"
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
    </ShelfEntryModalShell>
  );
}
