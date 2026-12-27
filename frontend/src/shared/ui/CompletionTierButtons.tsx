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
  bgClass?: string;
  platinumLabel?: string;
  showDurations?: boolean;
  size?: "sm" | "md";
}

export function CompletionTierButtons({
  value,
  onChange,
  tierDurationLabels,
  bgClass = "bg-[#0B0F17]",
  platinumLabel = "100%",
  showDurations = true,
  size = "sm",
}: CompletionTierButtonsProps) {
  return (
    <div
      className={`flex flex-wrap items-stretch gap-1 rounded-lg border border-white/10 ${bgClass} p-0.5`}
    >
      {SHORT_COMPLETION_TIER_OPTIONS.map((tier) => {
        const active = value === tier.value;
        const durationLabel = showDurations
          ? tierDurationLabels?.[tier.value]
          : null;
        const label =
          tier.value === "Platinum" ? platinumLabel : tier.label;
        const sizeClasses =
          size === "md"
            ? "px-2.5 py-1.5 text-xs whitespace-nowrap"
            : "px-2 py-1 text-[0.625rem]";
        return (
          <button
            key={tier.value}
            type="button"
            aria-pressed={active}
            aria-label={label}
            onClick={() => onChange(tier.value)}
            className={`font-hud-mono flex flex-auto flex-col items-center justify-center rounded-md font-semibold transition-colors ${sizeClasses} ${
              active
                ? "bg-[#8B5CF6]/25 text-[#E9D5FF]"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <span>{label}</span>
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
