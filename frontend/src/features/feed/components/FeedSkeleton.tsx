interface FeedSkeletonProps {
  count?: number;
}

export function FeedSkeleton({ count = 4 }: FeedSkeletonProps) {
  return (
    <div
      role="status"
      aria-label="Carregando feed de sessões"
      className="space-y-4"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          data-testid="feed-skeleton-card"
          className="animate-pulse rounded-2xl border border-white/[0.07] bg-[#13161D] p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-full bg-white/[0.07]" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-28 rounded bg-white/[0.07]" />
                <div className="h-2.5 w-20 rounded bg-white/[0.05]" />
              </div>
            </div>
            <div className="h-3 w-16 rounded bg-white/[0.05]" />
          </div>

          <div className="mt-4 flex items-center gap-4">
            <div className="h-20 w-14 shrink-0 rounded-lg bg-white/[0.07]" />
            <div className="flex-1 space-y-2.5">
              <div className="h-4 w-48 rounded bg-white/[0.07]" />
              <div className="h-3 w-24 rounded bg-white/[0.05]" />
              <div className="h-6 w-20 rounded-full bg-white/[0.07]" />
            </div>
          </div>

          <div className="mt-4 h-10 rounded-xl bg-[#0B0D11]/80 border border-white/[0.05]" />
        </div>
      ))}
    </div>
  );
}
