import { useState, type ChangeEvent, type DragEvent } from "react";
import { Trash2, Upload } from "lucide-react";
import { getAvatarInitials } from "../../../shared/lib/formatters";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const AVATAR_SIZE = 256;

/** Recorta o centro e reduz no navegador: a foto é guardada pequena, sem os metadados do arquivo. */
async function shrinkToAvatar(file: File) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(AVATAR_SIZE, side);
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const webp = canvas.toDataURL("image/webp", 0.85);
  if (webp.startsWith("data:image/webp")) return webp;
  // Navegador que não grava WebP devolve PNG, bem maior: usa JPEG com fundo no lugar da transparência.
  context.globalCompositeOperation = "destination-over";
  context.fillStyle = "#111622";
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export interface ProfileAppearanceFieldsProps {
  displayName: string;
  avatarUrl: string;
  onChangeAvatarUrl: (next: string) => void;
  onError: (message: string | null) => void;
}

export function ProfileAppearanceFields({
  displayName,
  avatarUrl,
  onChangeAvatarUrl,
  onError,
}: ProfileAppearanceFieldsProps) {
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const processImageFile = async (file: File) => {
    onError(null);
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
      onError("Escolha uma imagem PNG, JPG, WEBP ou GIF.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      onError("Imagem muito grande. Envie um arquivo de até 10 MB.");
      return;
    }
    try {
      onChangeAvatarUrl(await shrinkToAvatar(file));
    } catch {
      onError("Não foi possível ler o arquivo de imagem.");
    }
  };

  const handlePhotoFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processImageFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processImageFile(file);
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingFile(true);
        }}
        onDragLeave={() => setIsDraggingFile(false)}
        onDrop={handleDrop}
        className={`rounded-sm border p-4 space-y-3 transition-colors ${
          isDraggingFile
            ? "border-[#38BDF8] bg-[#38BDF8]/10"
            : "border-white/[0.08] bg-[#0B0F17]/75"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs text-zinc-300">
            {avatarUrl.trim() ? (
              <img src={avatarUrl.trim()} alt="" className="h-10 w-10 rounded-full object-cover" />
            ) : (
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0E1420] text-[#7DD3FC]">
                {getAvatarInitials(displayName)}
              </span>
            )}
            Foto do perfil
          </span>
          <div className="flex items-center gap-1.5">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-2.5 py-1 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/25 hover:text-white">
              <Upload className="h-3 w-3" />
              <span>Enviar foto</span>
              <input
                type="file"
                aria-label="Enviar foto de perfil"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handlePhotoFileChange}
                className="sr-only"
              />
            </label>
            {avatarUrl.trim() && (
              <button
                type="button"
                onClick={() => onChangeAvatarUrl("")}
                className="inline-flex items-center gap-1 rounded-sm border border-white/[0.08] bg-[#111622] px-2 py-1 text-xs text-zinc-400 hover:border-rose-500/40 hover:text-rose-200"
              >
                <Trash2 className="h-3 w-3" />
                <span>Remover</span>
              </button>
            )}
          </div>
        </div>

        <p className="text-xs text-zinc-500">PNG, JPG, WEBP ou GIF. Também dá para arrastar o arquivo até aqui.</p>
      </div>
    </div>
  );
}
