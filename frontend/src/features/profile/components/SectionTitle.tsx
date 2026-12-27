import type { ReactNode } from "react";
import { Link } from "react-router";

/** Título de seção da Estante e do Catálogo. */
export function SectionTitle({ titulo, total, para, children }: { titulo: string; total?: ReactNode; para?: string; children?: ReactNode }) {
  return (
    <div className="linha-some flex flex-wrap items-center justify-between gap-2 pb-1.5">
      <h2 className="font-hud-mono flex items-baseline gap-3 border-l-4 border-[#8B5CF6] pl-3 text-base font-medium text-[#F8FAFC]">
        {para ? <Link to={para} className="transition-colors hover:text-[#D8B4FE]">{titulo} →</Link> : titulo}
        <span className="text-xs font-normal text-slate-400">{total}</span>
      </h2>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}
