import { useState, type ChangeEvent, type DragEvent } from "react";
import { Camera, Eye, EyeOff, Trash2, Upload } from "lucide-react";

const MAX_UPLOAD_BYTES = 350 * 1024;

export interface ProfileAppearanceFieldsProps {
  avatarUrl: string;
  onChangeAvatarUrl: (next: string) => void;
  isProfilePublic: boolean;
  onToggleProfilePublic: () => void;
  onError: (message: string | null) => void;
}

export function ProfileAppearanceFields({
  avatarUrl,
  onChangeAvatarUrl,
  isProfilePublic,
  onToggleProfilePublic,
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
        className={`rounded-xl border p-4 space-y-3 transition-colors ${
          isDraggingFile
            ? "border-[#38BDF8] bg-[#38BDF8]/10"
            : "border-white/[0.08] bg-[#0B0F17]/75"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-hud-mono flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-300">
            <Camera className="h-3.5 w-3.5 text-[#38BDF8]" />
            Avatar do jogador
          </span>
          <div className="flex items-center gap-1.5">
            <label className="font-hud-mono inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-2.5 py-1 text-[10px] font-semibold text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/25 hover:text-white">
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
                className="font-hud-mono inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#111622] px-2 py-1 text-[10px] text-zinc-400 hover:border-rose-500/40 hover:text-rose-200"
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
          className="w-full rounded-lg bg-[#111622] border border-white/[0.08] px-3 py-2 text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
        />
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={isProfilePublic}
        onClick={onToggleProfilePublic}
        className="flex w-full items-center justify-between rounded-xl border border-white/[0.08] bg-[#0B0F17]/75 px-4 py-3.5 text-left transition-colors hover:border-white/20"
      >
        <div className="flex items-center gap-2.5">
          {isProfilePublic ? (
            <Eye className="h-4 w-4 text-[#10B981]" />
          ) : (
            <EyeOff className="h-4 w-4 text-zinc-400" />
          )}
          <div>
            <p className="font-hud-mono text-[11px] font-semibold text-zinc-100">
              {isProfilePublic ? "Perfil Público" : "Perfil Privado"}
            </p>
            <p className="text-[10px] text-zinc-400">
              {isProfilePublic
                ? "Visível para amigos e comunidade"
                : "Oculto na descoberta da comunidade"}
            </p>
          </div>
        </div>
        <span
          aria-hidden="true"
          className={`inline-flex h-5 w-9 items-center rounded-full border p-0.5 transition-colors ${
            isProfilePublic
              ? "border-[#10B981]/60 bg-[#10B981]/25 justify-end"
              : "border-white/15 bg-[#111622] justify-start"
          }`}
        >
          <span
            className={`h-3.5 w-3.5 rounded-full ${
              isProfilePublic ? "bg-[#10B981]" : "bg-zinc-500"
            }`}
          />
        </span>
      </button>
    </div>
  );
}
