import type { CompletionTier } from "../api/types";

export const SHORT_COMPLETION_TIER_OPTIONS: Array<{
  value: Exclude<CompletionTier, "None">;
  label: string;
}> = [
  { value: "MainStory", label: "História" },
  { value: "Explorer", label: "Explorador" },
  { value: "Platinum", label: "100%" },
];

export interface CompletionTierButtonsProps {
  value: Exclude<CompletionTier, "None">;
  onChange: (next: Exclude<CompletionTier, "None">) => void;
  tierDurationLabels?: Record<Exclude<CompletionTier, "None">, string | null>;
}

export function CompletionTierButtons({
  value,
  onChange,
  tierDurationLabels,
}: CompletionTierButtonsProps) {
  return (
    <div
      className={`flex flex-wrap items-stretch gap-1 rounded-lg border border-white/10 bg-[#0B0F17] p-0.5`}
    >
      {SHORT_COMPLETION_TIER_OPTIONS.map((tier) => {
        const active = value === tier.value;
        const durationLabel = tierDurationLabels?.[tier.value];
        return (
          <button
            key={tier.value}
            type="button"
            aria-pressed={active}
            aria-label={tier.label}
            onClick={() => onChange(tier.value)}
            className={`font-hud-mono flex flex-auto flex-col items-center justify-center rounded-md font-semibold transition-colors px-2 py-1 text-[0.625rem] ${
              active
                ? "bg-[#8B5CF6]/25 text-[#E9D5FF]"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <span>{tier.label}</span>
            {durationLabel && (
              <span className="text-[0.5625rem] font-normal tabular-nums text-zinc-400">
                ~{durationLabel}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
