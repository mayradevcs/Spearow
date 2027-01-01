import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type DragEvent, type KeyboardEvent, type PointerEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const AVATAR_SIZE = 256;
const ZOOM_MAXIMO = 4;

type Foto = { file: File; url: string; largura: number; altura: number };
type Enquadre = { x: number; y: number; zoom: number };

function ajustar(foto: Foto, { x, y, zoom }: Enquadre): Enquadre {
  const z = Math.min(ZOOM_MAXIMO, Math.max(1, zoom));
  const metade = Math.min(foto.largura, foto.altura) / z / 2;
  return {
    x: Math.min(foto.largura - metade, Math.max(metade, x)),
    y: Math.min(foto.altura - metade, Math.max(metade, y)),
    zoom: z,
  };
}

async function recortar(foto: Foto, { x, y, zoom }: Enquadre): Promise<string> {
  const bitmap = await createImageBitmap(foto.file);
  const lado = Math.min(foto.largura, foto.altura) / zoom;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(AVATAR_SIZE, Math.round(lado));
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, x - lado / 2, y - lado / 2, lado, lado, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const webp = canvas.toDataURL("image/webp", 0.85);
  if (webp.startsWith("data:image/webp")) return webp;
  context.globalCompositeOperation = "destination-over";
  context.fillStyle = "#111622";
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export function ProfileAvatarEditor({ hasPhoto, onChange, onError }: { hasPhoto: boolean; onChange: (next: string) => void; onError: (message: string | null) => void }) {
  const [foto, setFoto] = useState<Foto | null>(null);
  const [enquadre, setEnquadre] = useState<Enquadre>({ x: 0, y: 0, zoom: 1 });
  const arraste = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => () => void (foto && URL.revokeObjectURL(foto.url)), [foto]);

  const falhar = () => onError("Não foi possível ler o arquivo de imagem.");

  const enviar = (file: File | undefined) => {
    if (!file) return;
    onError(null);
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
      onError("Escolha uma imagem PNG, JPG, WEBP ou GIF.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      onError("Imagem muito grande. Envie um arquivo de até 10 MB.");
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setEnquadre({ x: img.naturalWidth / 2, y: img.naturalHeight / 2, zoom: 1 });
      setFoto({ file, url, largura: img.naturalWidth, altura: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      falhar();
    };
    img.src = url;
  };

  const salvar = async () => {
    if (!foto) return;
    try {
      onChange(await recortar(foto, enquadre));
    } catch {
      falhar();
    }
    setFoto(null);
  };

  const mover = (dx: number, dy: number, tela: number) => {
    if (!foto) return;
    setEnquadre((atual) => {
      const escala = Math.min(foto.largura, foto.altura) / atual.zoom / tela;
      return ajustar(foto, { ...atual, x: atual.x - dx * escala, y: atual.y - dy * escala });
    });
  };
  const aproximar = (zoom: number) => foto && setEnquadre((atual) => ajustar(foto, { ...atual, zoom }));
  const lado = foto ? Math.min(foto.largura, foto.altura) / enquadre.zoom : 1;

  return (
    <>
      <label
        onDragOver={(e: DragEvent) => e.preventDefault()}
        onDrop={(e: DragEvent) => {
          e.preventDefault();
          enviar(e.dataTransfer.files?.[0]);
        }}
        className="absolute inset-0 z-10 flex cursor-pointer items-center justify-center rounded-full text-sm font-semibold text-white"
        style={{ background: "rgb(0 0 0 / 0.6)", border: "1px dashed #8B5CF6" }}
      >
        Trocar foto
        <input
          type="file"
          aria-label="Enviar foto de perfil"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            enviar(e.target.files?.[0]);
            e.target.value = "";
          }}
          className="sr-only"
        />
      </label>
      {hasPhoto && (
        <button type="button" onClick={() => onChange("")} className="absolute left-1/2 z-20 -translate-x-1/2 cursor-pointer whitespace-nowrap text-xs text-[#C4B5FD]" style={{ top: "100%" }}>
          Remover foto
        </button>
      )}
      <Dialog.Root open={foto !== null} onOpenChange={(aberto) => !aberto && setFoto(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80" />
          <Dialog.Content aria-describedby={undefined} className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 space-y-4 overflow-y-auto rounded-md border border-white/[0.12] bg-[#0D1017] p-5 focus:outline-none" style={{ maxWidth: "26rem" }}>
            <div className="flex items-center justify-between gap-3">
              <Dialog.Title className="text-lg font-bold text-zinc-100">Editar foto</Dialog.Title>
              <Dialog.Close aria-label="Fechar" className="cursor-pointer text-slate-400 hover:text-zinc-100"><X className="h-4 w-4" /></Dialog.Close>
            </div>
            {foto && (
              <div
                role="application"
                tabIndex={0}
                aria-label="Posição da foto"
                className="relative mx-auto aspect-square w-full cursor-move select-none overflow-hidden bg-[#111622]"
                style={{ touchAction: "none" }}
                onWheel={(e) => aproximar(enquadre.zoom - e.deltaY * 0.002)}
                onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
                  const passo = { ArrowLeft: [10, 0], ArrowRight: [-10, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[e.key];
                  if (!passo) return;
                  e.preventDefault();
                  mover(passo[0]!, passo[1]!, e.currentTarget.clientWidth);
                }}
                onPointerDown={(e: PointerEvent<HTMLDivElement>) => {
                  arraste.current = { x: e.clientX, y: e.clientY };
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e: PointerEvent<HTMLDivElement>) => {
                  const antes = arraste.current;
                  if (!antes) return;
                  arraste.current = { x: e.clientX, y: e.clientY };
                  mover(e.clientX - antes.x, e.clientY - antes.y, e.currentTarget.clientWidth);
                }}
                onPointerUp={() => (arraste.current = null)}
                onPointerCancel={() => (arraste.current = null)}
              >
                <img
                  src={foto.url}
                  alt=""
                  draggable={false}
                  className="pointer-events-none absolute max-w-none"
                  style={{ width: `${(foto.largura / lado) * 100}%`, left: `${(0.5 - enquadre.x / lado) * 100}%`, top: `${(0.5 - enquadre.y / lado) * 100}%` }}
                />
                <div className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#8B5CF6]" style={{ boxShadow: "0 0 0 100vmax rgb(0 0 0 / 0.6)" }} />
              </div>
            )}
            <label className="flex items-center gap-3 text-xs text-slate-400">
              Zoom
              <input type="range" min={1} max={ZOOM_MAXIMO} step={0.01} value={enquadre.zoom} onChange={(e) => aproximar(Number(e.target.value))} className="w-full cursor-pointer accent-[#8B5CF6]" />
            </label>
            <div className="flex items-center justify-end gap-4">
              <Dialog.Close className="cursor-pointer px-6 py-2 text-sm font-semibold text-slate-300 hover:text-white">Cancelar</Dialog.Close>
              <button type="button" onClick={() => void salvar()} className="botao-principal cursor-pointer px-6 py-2 text-sm font-semibold" style={{ "--cor": "#C4B5FD" } as CSSProperties}>Salvar</button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
