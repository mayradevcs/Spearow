import { useState } from "react";
import { motion } from "motion/react";
import { BookmarkCheck, Clock, Play, Sparkles } from "lucide-react";
import { RadialDurationPicker } from "../../../shared/ui/RadialDurationPicker";
import { formatDurationCompact } from "../../../shared/lib/formatters";
import { MAX_CHECKPOINT_LENGTH } from "../../../shared/lib/sessionDuration";

interface ShowcasePreset {
  id: string;
  title: string;
  platform: string;
  genre: string;
  year: number;
  suggestedNote: string;
}

const SHOWCASE_PRESETS: ShowcasePreset[] = [
  {
    id: "expedition-33",
    title: "Clair Obscur: Expedition 33",
    platform: "PC",
    genre: "RPG",
    year: 2025,
    suggestedNote: "Ato II — derrotei o guardião da ponte e salvei no monólito.",
  },
  {
    id: "hollow-knight",
    title: "Hollow Knight",
    platform: "Switch",
    genre: "Metroidvania",
    year: 2017,
    suggestedNote: "Cheguei na Cidade das Lágrimas e melhorei o ferrão.",
  },
];

interface InteractiveShowcaseProps {
  onOpenRegister: () => void;
}

export function InteractiveShowcase({ onOpenRegister }: InteractiveShowcaseProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    SHOWCASE_PRESETS[0]!.id
  );
  const [previewMinutes, setPreviewMinutes] = useState<number>(90);
  const [note, setNote] = useState<string>(SHOWCASE_PRESETS[0]!.suggestedNote);
  const [simulatedTotalMinutes, setSimulatedTotalMinutes] = useState<number>(0);
  const [simulatedSessions, setSimulatedSessions] = useState<number>(0);
  const [savedCheckpoint, setSavedCheckpoint] = useState<string | null>(null);

  const preset =
    SHOWCASE_PRESETS.find((item) => item.id === selectedPresetId) ??
    SHOWCASE_PRESETS[0]!;
  const isPromotedToPlaying = simulatedSessions > 0;

  const handleSelectPreset = (nextPreset: ShowcasePreset) => {
    setSelectedPresetId(nextPreset.id);
    setNote(nextPreset.suggestedNote);
    setSimulatedTotalMinutes(0);
    setSimulatedSessions(0);
    setSavedCheckpoint(null);
  };

  const handleSimulateSession = () => {
    const cleanNote = note.trim().slice(0, MAX_CHECKPOINT_LENGTH);
    setSimulatedTotalMinutes((prev) => prev + previewMinutes);
    setSimulatedSessions((prev) => prev + 1);
    if (cleanNote) {
      setSavedCheckpoint(cleanNote);
    }
  };

  return (
    <section
      data-testid="landing-interactive-showcase"
      className="rounded-2xl border border-white/10 bg-[#111622] p-5 sm:p-7 shadow-2xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div>
          <p className="font-hud-mono text-[11px] uppercase tracking-widest text-[#38BDF8]">
            [ SIMULADOR HUD // TESTE AO VIVO ]
          </p>
          <h2 className="mt-1 text-xl sm:text-2xl font-bold text-zinc-100">
            Experimente o Relógio Radial e o Save Slot
          </h2>
        </div>

        <div className="inline-flex rounded-lg border border-white/10 bg-[#0B0F17] p-1">
          {SHOWCASE_PRESETS.map((item) => {
            const active = item.id === preset.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectPreset(item)}
                className={`relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active ? "text-white" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="showcase-game-tab"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-md border border-[#38BDF8]/40 bg-[#38BDF8]/15"
                  />
                )}
                <span className="relative z-10">{item.title.split(":")[0]}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-center">
        {/* Painel Esquerdo: Seletor Radial SVG real */}
        <div className="rounded-xl border border-white/[0.08] bg-[#161C2B] p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-hud-mono text-[11px] uppercase tracking-wider text-zinc-400">
              01 // Tempo da jogatina
            </span>
            <span className="font-hud-mono rounded border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-2 py-0.5 text-[10px] text-[#8B5CF6]">
              SNAP 15M
            </span>
          </div>
          <RadialDurationPicker
            value={previewMinutes}
            onChange={setPreviewMinutes}
          />
        </div>

        {/* Painel Direito: Save Slot (140 chars) + Cartão ao vivo */}
        <div className="space-y-4">
          <div className="rounded-xl border border-white/[0.08] bg-[#161C2B] p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-zinc-100">
                  {preset.title}
                </h3>
                <p className="font-hud-mono text-[11px] text-zinc-400">
                  {preset.platform} • {preset.genre} • {preset.year}
                </p>
              </div>

              <span
                data-testid="showcase-status-badge"
                className={`font-hud-mono inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ${
                  isPromotedToPlaying
                    ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#10B981] hud-glow-emerald"
                    : "border-[#38BDF8]/35 bg-[#38BDF8]/10 text-[#38BDF8]"
                }`}
              >
                {isPromotedToPlaying ? "JOGANDO AGORA" : "QUERO JOGAR"}
              </span>
            </div>

            <div className="font-hud-mono flex flex-wrap items-center gap-4 text-xs text-zinc-300">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#38BDF8]" />
                {simulatedTotalMinutes > 0
                  ? formatDurationCompact(simulatedTotalMinutes)
                  : "0m registrados"}
              </span>
              <span className="text-zinc-400">
                {simulatedSessions}{" "}
                {simulatedSessions === 1 ? "sessão" : "sessões"}
              </span>
            </div>

            <div className="rounded-lg border-l-2 border-l-[#8B5CF6] bg-[#111622] px-3 py-2.5">
              <div className="mb-1 flex items-center gap-1.5 font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
                <BookmarkCheck className="h-3 w-3 text-[#8B5CF6]" />
                <span>Save Slot // Último checkpoint</span>
              </div>
              {savedCheckpoint ? (
                <p className="text-xs leading-relaxed text-zinc-200">
                  “{savedCheckpoint}”
                </p>
              ) : (
                <p className="text-xs italic text-zinc-500">
                  Simule um registro abaixo para gravar seu primeiro checkpoint.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="showcase-checkpoint-input"
                className="font-medium text-zinc-300"
              >
                02 // Onde você parou na história?
              </label>
              <span
                data-testid="showcase-checkpoint-counter"
                className={`font-hud-mono text-[11px] tabular-nums ${
                  note.length >= MAX_CHECKPOINT_LENGTH
                    ? "text-amber-300"
                    : "text-zinc-400"
                }`}
              >
                {note.length}/{MAX_CHECKPOINT_LENGTH}
              </span>
            </div>

            <textarea
              id="showcase-checkpoint-input"
              aria-label="Testar checkpoint de até 140 caracteres"
              rows={2}
              maxLength={MAX_CHECKPOINT_LENGTH}
              value={note}
              onChange={(e) =>
                setNote(e.target.value.slice(0, MAX_CHECKPOINT_LENGTH))
              }
              placeholder="Ex: Cheguei no hospital e peguei a chave..."
              className="w-full resize-none rounded-xl border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={handleSimulateSession}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-4 py-2.5 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/25 hover:text-white hud-glow-cyan"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>
                Simular registro ({formatDurationCompact(previewMinutes)})
              </span>
            </motion.button>

            {isPromotedToPlaying && (
              <button
                type="button"
                onClick={onOpenRegister}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#10B981]/45 bg-[#10B981]/15 px-3.5 py-2.5 text-xs font-semibold text-[#10B981] transition-colors hover:bg-[#10B981]/25"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Criar minha conta</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
