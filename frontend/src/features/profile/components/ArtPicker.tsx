import { useRef } from "react";
import type { GameArt } from "../api/profileLayoutApi";

interface ArtPickerProps {
  artes: GameArt[];
  arte: string;
  altura: number;
  proporcao: number;
  titulo: string;
  onSelect: (url: string) => void;
  onMove: (altura: number) => void;
}

export const nomeDaArte = (url: string) => url.slice(url.lastIndexOf("/") + 1).replace(/\.\w+$/, "");

export const marcaSelecionada = (ativo: boolean) => ({ outline: ativo ? "2px solid #A78BFA" : "none", outlineOffset: "1px" });

export function ArtGrid({ artes, selecionada, onSelect }: { artes: GameArt[]; selecionada?: string; onSelect: (url: string) => void }) {
  return (
    <div className="grid" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "0.5rem" }}>
      {artes.map(({ url, thumbUrl }, i) => (
        <button key={url} type="button" aria-label={`Arte ${i + 1}`} aria-pressed={url === selecionada} onClick={() => onSelect(url)} className="cursor-pointer bg-[#111622] transition-[filter] hover:brightness-125" style={{ aspectRatio: "16 / 9", ...marcaSelecionada(url === selecionada) }}>
          <img src={thumbUrl} alt="" className="h-full w-full object-cover" />
        </button>
      ))}
    </div>
  );
}

export function ArtPicker({ artes, arte, altura, proporcao, titulo, onSelect, onMove }: ArtPickerProps) {
  const arraste = useRef<{ y: number; altura: number; sobra: number } | null>(null);
  const atual = artes.find((a) => nomeDaArte(a.url) === nomeDaArte(arte));
  const mover = (valor: number) => onMove(Math.round(Math.min(100, Math.max(0, valor))));

  return (
    <>
      <p className="text-xs text-slate-400">Arraste a imagem para cima ou para baixo</p>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Posição da imagem"
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={altura}
        className="w-full bg-[#111622]"
        style={{ aspectRatio: proporcao, cursor: "ns-resize", touchAction: "none" }}
        onKeyDown={(ev) => {
          if (ev.key !== "ArrowUp" && ev.key !== "ArrowDown") return;
          ev.preventDefault();
          mover(altura + (ev.key === "ArrowUp" ? -5 : 5));
        }}
        onPointerDown={(ev) => {
          const img = ev.currentTarget.querySelector("img");
          if (!img?.naturalWidth) return;
          const sobra = (ev.currentTarget.clientWidth * img.naturalHeight) / img.naturalWidth - ev.currentTarget.clientHeight;
          if (sobra <= 0) return;
          arraste.current = { y: ev.clientY, altura, sobra };
          ev.currentTarget.setPointerCapture(ev.pointerId);
        }}
        onPointerMove={(ev) => {
          const a = arraste.current;
          if (a) mover(a.altura - ((ev.clientY - a.y) / a.sobra) * 100);
        }}
        onPointerUp={() => (arraste.current = null)}
        onPointerCancel={() => (arraste.current = null)}
      >
        <img src={atual?.thumbUrl ?? arte} alt="" draggable={false} className="h-full w-full object-cover" style={{ objectPosition: `50% ${altura}%` }} />
      </div>
      <p className="text-xs text-slate-400">Arte de {titulo}</p>
      <ArtGrid artes={artes} selecionada={atual?.url} onSelect={onSelect} />
    </>
  );
}
