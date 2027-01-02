import { Play } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { SectionTitle } from "./SectionTitle";
import { ProfileWantToPlayBox } from "./ProfileWantToPlayBox";
import { fileiras } from "../lib/profileLayout";
import { ROUTES, buildShelfPath } from "../../../app/routes/paths";

export function ProfileWantToPlaySection({ lista, largura, isLoading, onStartGame, onOpenCampaignDrawer }: { lista: ShelfEntryDto[]; largura: number; isLoading?: boolean; onStartGame?: (entryId: string) => Promise<void>; onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void }) {
  const [erro, setErro] = useState<string | null>(null);
  if (isLoading || (largura < 560 && lista.length > 2) || lista.length * 176 - 16 > largura * 0.9) {
    return <ProfileWantToPlayBox wantToPlayList={lista} isLoading={isLoading} onStartGame={onStartGame} onOpenCampaignDrawer={onOpenCampaignDrawer} />;
  }

  const iniciar = (entry: ShelfEntryDto) => {
    setErro(null);
    onStartGame?.(entry.id).catch(() => setErro(`Não foi possível iniciar ${entry.title}.`));
  };
  const celulas = lista.map((entry) => (
    <div key={entry.id} className="flex min-w-0 items-center gap-4">
      <button type="button" onClick={() => onOpenCampaignDrawer?.(entry)} aria-label={`Ver save slots de ${entry.title}`} className="aspect-[2/3] shrink-0 cursor-pointer overflow-hidden rounded-md bg-[#111622]" style={{ width: "6.5rem" }}>
        {entry.coverUrl && <img src={entry.coverUrl} alt={entry.title} className="h-full w-full object-cover" />}
      </button>
      <div className="min-w-0">
        <p className="line-clamp-2 text-sm font-semibold text-[#F8FAFC]">{entry.title}</p>
        <p className="font-hud-mono text-xs text-slate-400">{[entry.platform, entry.releaseYear > 0 ? entry.releaseYear : null].filter(Boolean).join(" · ")}</p>
        {onStartGame && (
          <button type="button" onClick={() => iniciar(entry)} aria-label={`Iniciar ${entry.title}`} className="font-hud-mono mt-1 inline-flex items-center gap-1 text-xs text-[#34D399] transition-[filter] hover:brightness-125">
            <Play className="h-2.5 w-2.5 fill-current" />
            Iniciar
          </button>
        )}
      </div>
    </div>
  ));
  if (lista.length <= 1) {
    celulas.push(
      <div key="convite" className="flex min-w-0 flex-col justify-center gap-2">
        <p className="text-sm font-medium text-[#F8FAFC]">{lista.length === 0 ? "O que você quer jogar?" : "O que vem depois?"}</p>
        <p className="text-xs leading-relaxed text-slate-400">Marque no Catálogo e sua fila aparece aqui.</p>
        <Link to={ROUTES.CATALOG} className="font-hud-mono text-xs text-[#C4B5FD] transition-colors hover:text-[#D8B4FE]">Escolher no Catálogo →</Link>
      </div>
    );
  }

  return (
    <section data-testid="profile-want-to-play-box" className="flex flex-col gap-4">
      <SectionTitle titulo="Quero Jogar" total={lista.length} para={buildShelfPath("quero-jogar")} />
      {erro && <p role="alert" className="text-xs text-rose-300">{erro}</p>}
      {fileiras(celulas, Math.max(1, Math.floor(largura / 215))).map((fileira, i) => (
        <div key={i} className="grid gap-6" style={{ gridTemplateColumns: `repeat(${fileira.length}, minmax(0, 1fr))` }}>{fileira}</div>
      ))}
    </section>
  );
}
