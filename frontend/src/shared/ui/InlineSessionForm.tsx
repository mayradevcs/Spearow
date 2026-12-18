import { useState, type FormEvent } from "react";
import { parseSessionMinutes } from "../lib/sessionTimeParser";

export interface InlineSessionFormProps {
  onSubmit: (payload: {
    percentageReached: number;
    minutesPlayed: number | null;
    note: string | null;
  }) => Promise<void>;
  onClose: () => void;
  defaultPercentage?: number;
  maxCheckpointLength?: number;
}

export function InlineSessionForm({
  onSubmit,
  onClose,
  defaultPercentage = 50,
  maxCheckpointLength = 140,
}: InlineSessionFormProps) {
  const [hoursInput, setHoursInput] = useState("1");
  const [minutesInput, setMinutesInput] = useState("0");
  const [noteInput, setNoteInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const totalMinutes = parseSessionMinutes(hoursInput, minutesInput);
    setIsSubmitting(true);
    try {
      await onSubmit({
        percentageReached: defaultPercentage,
        minutesPlayed: totalMinutes,
        note: noteInput.trim() ? noteInput.trim().slice(0, maxCheckpointLength) : null,
      });
      setNoteInput("");
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="rounded-lg border border-[#38BDF8]/30 bg-[#161C2B] p-3.5 space-y-2.5"
    >
      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1">
          <span className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
            Horas
          </span>
          <input
            type="text"
            value={hoursInput}
            onChange={(e) => setHoursInput(e.target.value)}
            className="w-full rounded-md border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-xs text-white"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400">
            Minutos
          </span>
          <input
            type="text"
            value={minutesInput}
            onChange={(e) => setMinutesInput(e.target.value)}
            className="w-full rounded-md border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-xs text-white"
          />
        </label>
      </div>
      <input
        type="text"
        maxLength={maxCheckpointLength}
        value={noteInput}
        onChange={(e) => setNoteInput(e.target.value)}
        placeholder="Checkpoint de hoje (até 140 chars)"
        className="w-full rounded-md border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500"
      />
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="px-2.5 py-1 text-xs text-zinc-400 hover:text-white"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="hud-cut-sm border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-3 py-1 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/30 disabled:opacity-50"
        >
          {isSubmitting ? "Salvando..." : "Salvar"}
        </button>
      </div>
    </form>
  );
}
