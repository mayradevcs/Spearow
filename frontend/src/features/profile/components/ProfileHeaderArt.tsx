import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Pencil, X } from "lucide-react";
import { useGameArt, useProfileLayout } from "../api/profileLayoutApi";
import { useEdicao } from "../lib/profileEditStore";
import { marcaSelecionada } from "./ArtPicker";

interface ProfileHeaderArtProps {
  gameId: string;
  title: string;
  art: string;
  position: number;
  onBroken: () => void;
}

export function useHeaderArt(gameId: string | null, bannerUrl: string | null | undefined, broken: string | undefined) {
  const { layout, loaded, publish } = useProfileLayout();
  const artes = useGameArt(gameId);
  const chosen = gameId && layout.headerGameId === gameId ? layout.headerArtUrl : null;
  const first = artes[0]?.url;

  const tried = useRef<string | null>(null);

  useEffect(() => {
    if (loaded && gameId && tried.current !== gameId && !chosen && first?.startsWith("https://cdn2.steamgriddb.com/")) {
      tried.current = gameId;
      void publish({ headerGameId: gameId, headerArtUrl: first });
    }
  }, [loaded, gameId, chosen, first, publish]);

  const banner = bannerUrl?.replace("/t_screenshot_big/", "/t_1080p/");
  if (chosen && chosen !== broken) return { art: chosen, position: 50 };
  return { art: banner && banner !== broken ? banner : null, position: 0 };
}

export function ProfileHeaderArt({ gameId, title, art, position, onBroken }: ProfileHeaderArtProps) {
  const { publish } = useProfileLayout();
  const artes = useGameArt(gameId);
  const [aberto, setAberto] = useState(false);
  const [rascunho, setRascunho] = useState(art);
  const salvar = () => void publish({ headerGameId: gameId, headerArtUrl: rascunho });
  const { editando } = useEdicao();
  const nomeDaArte = (url: string) => url.slice(url.lastIndexOf("/") + 1).replace(/\.\w+$/, "");
  const atual = artes.find((a) => nomeDaArte(a.url) === nomeDaArte(rascunho));

  return (
    <div className="relative -mt-8 mx-[calc(50%-50vw)] w-screen">
      <img
        key={art}
        src={art}
        alt=""
        onError={(e) => e.currentTarget.dataset.broken && onBroken()}
        className="h-[260px] w-full select-none object-cover sm:h-[360px] xl:h-[460px] 2xl:h-[520px] [mask-image:linear-gradient(to_bottom,black_35%,rgb(0_0_0/0.7)_55%,rgb(0_0_0/0.35)_70%,rgb(0_0_0/0.1)_83%,transparent_95%)]"
        draggable={false}
        style={{ objectPosition: `50% ${position}%` }}
      />
      {editando && artes.length > 0 && (
        <Dialog.Root open={aberto} onOpenChange={(valor) => { setAberto(valor); if (valor) setRascunho(art); }}>
          <Dialog.Trigger asChild>
            <button type="button" className="absolute right-4 top-4 inline-flex cursor-pointer items-center gap-1 rounded-sm bg-black/60 px-2 py-1 font-hud-mono text-[0.6875rem] text-slate-200">
              <Pencil className="h-3 w-3" aria-hidden="true" />
              Trocar arte
            </button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80" />
            <Dialog.Content aria-describedby={undefined} className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 space-y-3 overflow-y-auto rounded-md border border-white/[0.12] bg-[#0D1017] p-5 focus:outline-none" style={{ maxWidth: "36rem" }}>
              <div className="flex items-center justify-between gap-3">
                <Dialog.Title className="text-lg font-bold text-zinc-100">Arte do topo</Dialog.Title>
                <Dialog.Close aria-label="Fechar" className="cursor-pointer text-slate-400 hover:text-zinc-100"><X className="h-4 w-4" /></Dialog.Close>
              </div>
              <img src={atual?.thumbUrl ?? rascunho} alt="" className="w-full bg-[#111622] object-cover" style={{ aspectRatio: 3 }} />
              <p className="text-xs text-slate-400">Arte de {title}</p>
              <div className="grid" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "0.5rem" }}>
                {artes.map(({ url, thumbUrl }, i) => (
                  <button key={url} type="button" aria-label={`Arte ${i + 1}`} aria-pressed={url === atual?.url} onClick={() => setRascunho(url)} className="cursor-pointer bg-[#111622] transition-[filter] hover:brightness-125" style={{ aspectRatio: "16 / 9", ...marcaSelecionada(url === atual?.url) }}>
                    <img src={thumbUrl} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
              <div className="flex shrink-0 items-center justify-end gap-4">
              <Dialog.Close className="cursor-pointer px-6 py-2 text-sm font-semibold text-slate-300 hover:text-white">Cancelar</Dialog.Close>
              <Dialog.Close onClick={salvar} className="botao-principal cursor-pointer px-6 py-2 text-sm font-semibold" style={{ "--cor": "#C4B5FD" } as React.CSSProperties}>Salvar</Dialog.Close>
            </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </div>
  );
}
