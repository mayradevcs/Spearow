import { useMemo, useState, type FormEvent } from "react";
import type { CompletionTier, ShelfEntryDto } from "../../../shared/api/types";
import { buildCompletionYearOptions } from "../../../shared/lib/completionOptions";
import { CompletionTierButtons } from "../../../shared/ui/CompletionTierButtons";
import {
  getErrorMessage,
  validateRunYear,
  type ReplayPayload,
} from "../lib/campaignDrawerHelpers";

export interface CampaignReplayFormProps {
  entry: ShelfEntryDto;
  gameReplayPlatforms: string[];
  registeredRunPlatformsSet: Set<string>;
  tierDurationLabels: Record<Exclude<CompletionTier, "None">, string | null>;
  maxYear: number;
  onSubmit: (userGameId: string, payload: ReplayPayload) => Promise<void>;
  onClose: () => void;
}

export function CampaignReplayForm({
  entry,
  gameReplayPlatforms,
  registeredRunPlatformsSet,
  tierDurationLabels,
  maxYear,
  onSubmit,
  onClose,
}: CampaignReplayFormProps) {
  const initialPlatform =
    gameReplayPlatforms.find(
      (p) => !registeredRunPlatformsSet.has(p.toLowerCase())
    ) ?? "";

  const yearOptions = useMemo(
    () => buildCompletionYearOptions(entry.releaseYear, maxYear),
    [entry.releaseYear, maxYear]
  );

  const [platform, setPlatform] = useState(initialPlatform);
  const [status, setStatus] = useState<"jogando-agora" | "finalizados">(
    "jogando-agora"
  );
  const [year, setYear] = useState(() => String(yearOptions[0] ?? maxYear));
  const [tier, setTier] = useState<Exclude<CompletionTier, "None">>("MainStory");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanPlatform = platform.trim();
    if (!cleanPlatform) {
      setError("Informe uma plataforma para o replay.");
      return;
    }
    if (
      !gameReplayPlatforms.some(
        (p) => p.toLowerCase() === cleanPlatform.toLowerCase()
      )
    ) {
      setError(`Plataforma "${cleanPlatform}" não está disponível para este jogo.`);
      return;
    }
    if (registeredRunPlatformsSet.has(cleanPlatform.toLowerCase())) {
      setError(`Plataforma "${cleanPlatform}" já registrada neste jogo.`);
      return;
    }
    const yearValidation = validateRunYear(
      year,
      status,
      maxYear,
      entry.releaseYear
    );
    if (yearValidation.error) {
      setError(yearValidation.error);
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await onSubmit(entry.userGameId ?? entry.id, {
        platform: cleanPlatform,
        status,
        completionTier: status === "finalizados" ? tier : "None",
        completedYear:
          status === "finalizados" ? yearValidation.parsedYear : null,
      });
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Não foi possível registrar o replay."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="shrink-0 space-y-3 border-b border-white/[0.08] bg-[#111622] px-5 py-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-hud-mono text-[10px] font-semibold uppercase tracking-wider text-[#C084FC]">
          NOVO REPLAY // OUTRA PLATAFORMA
        </span>
        <button
          type="button"
          onClick={onClose}
          className="font-hud-mono text-[10px] uppercase text-zinc-400 hover:text-zinc-200"
        >
          Fechar
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="font-hud-mono rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200"
        >
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-1.5">
        {gameReplayPlatforms.map((plat) => {
          const isBlocked = registeredRunPlatformsSet.has(plat.toLowerCase());
          const isSelected =
            platform.trim().toLowerCase() === plat.toLowerCase();
          return (
            <button
              key={plat}
              type="button"
              disabled={isBlocked}
              onClick={() => setPlatform(plat)}
              className={`font-hud-mono inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] transition-colors ${
                isBlocked
                  ? "cursor-not-allowed border-white/[0.06] bg-[#0B0F17] text-zinc-500 opacity-55"
                  : isSelected
                    ? "border-[#38BDF8]/70 bg-[#38BDF8]/20 text-white"
                    : "border-white/10 bg-[#161C2B] text-zinc-300 hover:border-[#38BDF8]/40"
              }`}
            >
              <span>{plat}</span>
              {isBlocked && (
                <span className="text-[9px] text-rose-300">Já registrado</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <select
          aria-label="Plataforma do replay"
          value={platform}
          onChange={(e) => setPlatform(e.target.value)}
          className="rounded-lg border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-[#38BDF8] focus:outline-none"
        >
          <option value="" disabled>
            Selecione uma plataforma disponível
          </option>
          {gameReplayPlatforms.map((plat) => {
            const isBlocked = registeredRunPlatformsSet.has(plat.toLowerCase());
            return (
              <option key={plat} value={plat} disabled={isBlocked}>
                {isBlocked ? `${plat} (Já registrado)` : plat}
              </option>
            );
          })}
        </select>
        <select
          aria-label="Status do replay"
          value={status}
          onChange={(e) =>
            setStatus(e.target.value as "jogando-agora" | "finalizados")
          }
          className="rounded-lg border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-[#38BDF8] focus:outline-none"
        >
          <option value="jogando-agora">Jogando</option>
          <option value="finalizados">Zerado</option>
        </select>
      </div>

      {status === "finalizados" && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <select
            aria-label="Ano do replay"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            required
            className="font-hud-mono tabular-nums rounded-lg border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-[#8B5CF6] focus:outline-none"
          >
            {yearOptions.map((itemYear) => (
              <option key={itemYear} value={String(itemYear)}>
                {itemYear}
              </option>
            ))}
          </select>
          <CompletionTierButtons
            value={tier}
            onChange={setTier}
            tierDurationLabels={tierDurationLabels}
          />
        </div>
      )}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-white/10 bg-[#161C2B] px-3 py-1 text-[11px] text-zinc-300 hover:bg-[#1b2234]"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={
            isSubmitting ||
            !platform.trim() ||
            registeredRunPlatformsSet.has(platform.trim().toLowerCase())
          }
          className="hud-cut-sm border border-[#10B981]/60 bg-[#10B981]/20 px-3.5 py-1 text-[11px] font-semibold text-[#10B981] hover:bg-[#10B981]/30 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? "Salvando..." : "Salvar Replay"}
        </button>
      </div>
    </form>
  );
}
