import type { ReactNode } from "react";

export function HomeSection({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 space-y-4">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/[0.12] pb-2">
        <h2 className="font-hud-mono border-l-4 border-[#8B5CF6] pl-3 text-base font-medium uppercase tracking-wider text-white">
          {title}
        </h2>
        {aside}
      </header>
      {children}
    </section>
  );
}
