import { useState, type ChangeEvent, type DragEvent } from "react";
import { Trash2, Upload } from "lucide-react";
import { getAvatarInitials } from "../../../shared/lib/formatters";

const MAX_UPLOAD_BYTES = 350 * 1024;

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

  const processImageFile = (file: File) => {
    onError(null);
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
      onError("Escolha uma imagem PNG, JPG, WEBP ou GIF.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      onError("Imagem muito grande. Envie um arquivo de até 350 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChangeAvatarUrl(reader.result);
      }
    };
    reader.onerror = () => {
      onError("Não foi possível ler o arquivo de imagem.");
    };
    reader.readAsDataURL(file);
  };

  const handlePhotoFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processImageFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processImageFile(file);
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

        <input
          type="url"
          aria-label="URL da foto de perfil"
          value={avatarUrl.startsWith("data:") ? "" : avatarUrl}
          onChange={(e) => onChangeAvatarUrl(e.target.value)}
          placeholder={
            avatarUrl.startsWith("data:")
              ? "Foto carregada do dispositivo (ou cole URL https://...)"
              : "Arraste uma imagem ou cole URL (https://...)"
          }
          className="w-full rounded-sm bg-[#111622] border border-white/[0.08] px-3 py-2 text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
        />
      </div>
    </div>
  );
}
