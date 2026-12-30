import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Search, X } from "lucide-react";
import type { ShelfEntryDto } from "../../../shared/api/types";
import { useProfileLayout, type GameArt } from "../api/profileLayoutApi";
import { ArtPicker, marcaSelecionada } from "./ArtPicker";

interface ProfileHighlightPickerProps {
  zerados: ShelfEntryDto[];
  destaque?: ShelfEntryDto;
  artes: GameArt[];
  arte?: string;
  proporcao: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProfileHighlightPicker({ zerados, destaque, artes, arte, proporcao, open, onOpenChange }: ProfileHighlightPickerProps) {
  const { layout, save, publish } = useProfileLayout();
  const [busca, setBusca] = useState("");
  const lista = zerados.filter((e) => e.title.toLowerCase().includes(busca.trim().toLowerCase()));

  useEffect(() => {
    if (open && destaque && !layout.highlightArtUrl && artes[0]) save({ highlightArtUrl: artes[0].url });
  }, [open, destaque, layout.highlightArtUrl, artes, save]);

  return (
  <Dialog.Root open={open} onOpenChange={(aberto) => { onOpenChange(aberto); setBusca(""); if (!aberto) void publish(); }}>
    {!destaque && (
      <Dialog.Trigger asChild>
        <button type="button" className="cursor-pointer text-xs text-[#C4B5FD]">Escolher jogo em destaque</button>
      </Dialog.Trigger>
    )}
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80" />
      <Dialog.Content aria-describedby={undefined} className="fixed left-1/2 top-1/2 z-50 flex max-h-[85vh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-md border border-white/[0.12] bg-[#0D1017] focus:outline-none" style={{ maxWidth: "48rem" }}>
        <div className="shrink-0 space-y-3 border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <Dialog.Title className="text-lg font-bold text-zinc-100">Jogo em destaque</Dialog.Title>
            <Dialog.Close aria-label="Fechar" className="cursor-pointer text-slate-400 hover:text-zinc-100"><X className="h-4 w-4" /></Dialog.Close>
          </div>
          <label className="flex items-center gap-2 rounded-sm border border-white/[0.12] px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <input aria-label="Buscar jogo zerado" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={`Buscar nos ${zerados.length} zerados`} className="w-full min-w-0 bg-transparent text-sm text-zinc-100 focus:outline-none" />
          </label>
        </div>
        <div className="flex min-h-0 flex-1 flex-wrap items-start overflow-y-auto px-5 py-4" style={{ gap: "1.25rem" }}>
          <div className="min-w-0" style={{ flex: "1 1 14rem" }}>
            <div className="flex flex-col overflow-y-auto" style={{ maxHeight: "22rem", gap: "0.25rem", padding: "2px" }}>
              {lista.map((e) => (
                <button key={e.id} type="button" aria-pressed={e.gameId === destaque?.gameId} onClick={() => save({ highlightGameId: e.gameId, highlightArtUrl: null, highlightArtPosition: 50 })} className="flex w-full min-w-0 shrink-0 cursor-pointer items-center gap-3 rounded-sm text-left transition-[filter] hover:brightness-125" style={{ padding: "0.25rem", ...marcaSelecionada(e.gameId === destaque?.gameId) }}>
                  <span className="block shrink-0 bg-[#111622]" style={{ width: "2.25rem", aspectRatio: "2 / 3" }}>
                    {e.coverUrl && <img src={e.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover" />}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm text-zinc-100" title={e.title}>{e.title}</span>
                    <span className="truncate font-hud-mono text-[0.6875rem] text-slate-400">{e.platform}</span>
                  </span>
                </button>
              ))}
            </div>
            {lista.length === 0 && <p className="text-sm text-slate-400">Nenhum zerado com esse nome.</p>}
          </div>
          {destaque && arte && (
            <div className="min-w-0 space-y-3" style={{ flex: "2 1 18rem" }}>
              <ArtPicker artes={artes} arte={arte} altura={layout.highlightArtPosition} proporcao={proporcao} titulo={destaque.title} onSelect={(url) => save({ highlightArtUrl: url, highlightArtPosition: 50 })} onMove={(highlightArtPosition) => save({ highlightArtPosition })} />
            <div className="flex items-center justify-between gap-3">
              <button type="button" onClick={() => save({ highlightGameId: null, highlightArtUrl: null })} className="cursor-pointer text-xs text-[#C4B5FD]">Tirar destaque</button>
              <Dialog.Close className="botao-principal cursor-pointer px-3 text-xs font-semibold" style={{ "--cor": "#C4B5FD" } as React.CSSProperties}>Concluir</Dialog.Close>
            </div>
          </div>
          )}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
  );
}
