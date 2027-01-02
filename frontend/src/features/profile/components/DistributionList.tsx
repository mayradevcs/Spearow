import type { DistributionItemDto } from "../../../shared/api/types";

interface DistributionListProps {
  heading?: string;
  items: DistributionItemDto[];
  unit?: [string, string];
  formatName?: (name: string) => string;
}

export function DistributionList({
  heading,
  items,
  unit = ["jogo", "jogos"],
  formatName = (name) => name,
}: DistributionListProps) {
  return (
    <div className="min-w-0 space-y-2">
      {heading && <p className="text-xs text-slate-400">{heading}</p>}
      {items.length === 0 ? (
        <p className="text-[0.6875rem] text-slate-400">Sem dados ainda</p>
      ) : (
        items.map((item) => (
          <div key={item.name} className="flex items-center gap-2 text-[0.6875rem]">
            <span title={item.name} className="w-24 shrink-0 truncate text-[#F8FAFC]">
              {formatName(item.name)}
            </span>
            <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-white/[0.04]">
              <div
                className="h-full rounded-full bg-[#8B5CF6]/60"
                style={{ width: `${item.sharePct && Math.max(6, Math.min(100, item.sharePct))}%` }}
              />
            </div>
            <span
              title={`${item.gameCount} ${unit[item.gameCount === 1 ? 0 : 1]}`}
              className="w-8 shrink-0 text-right font-hud-mono text-slate-400"
            >
              {item.sharePct}%
            </span>
          </div>
        ))
      )}
    </div>
  );
}
