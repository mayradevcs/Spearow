import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Loader2,
  Lock,
  Pencil,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ApiError } from "../../../shared/api/apiClient";
import type {
  AvatarColor,
  PlayerProfileDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { getAvatarInitials } from "../../../shared/lib/formatters";

const AVATAR_GRADIENTS: Record<AvatarColor, string> = {
  violet: "from-[#8B5CF6] to-purple-700",
  fuchsia: "from-fuchsia-500 to-pink-700",
  indigo: "from-[#38BDF8] to-indigo-700",
  emerald: "from-[#10B981] to-teal-700",
};

const PLATFORMS = [
  "PC",
  "PlayStation 5",
  "PlayStation 4",
  "Nintendo Switch",
  "Xbox Series X|S",
  "Steam Deck",
  "Mobile",
  "Emulador",
];

const COLORS: { value: AvatarColor; label: string; swatch: string }[] = [
  { value: "violet", label: "Roxo", swatch: "bg-[#8B5CF6]" },
  { value: "fuchsia", label: "Fúcsia", swatch: "bg-fuchsia-500" },
  { value: "indigo", label: "Índigo", swatch: "bg-[#38BDF8]" },
  { value: "emerald", label: "Esmeralda", swatch: "bg-[#10B981]" },
];

const MAX_BIO_LENGTH = 280;
const MAX_UPLOAD_BYTES = 350 * 1024;

export interface UpdateProfilePayload {
  displayName: string;
  bio: string;
  favoritePlatform: string;
  avatarColor: AvatarColor;
  avatarUrl: string | null;
}

export interface ProfileHeaderCardProps {
  player: PlayerProfileDto;
  activeGame: ShelfEntryDto | null;
  dominantGenre: string | null;
  onUpdateProfile: (payload: UpdateProfilePayload) => Promise<void>;
}

/**
 * Ilustração vetorial HUD estática de controle de videogame como detalhe sutil no fundo do card.
 */
function HudGamepadArt() {
  return (
    <div
      data-testid="profile-gamepad-art"
      aria-hidden="true"
      className="pointer-events-none hidden md:flex items-center justify-center absolute right-10 top-1/2 -translate-y-1/2 -rotate-6 select-none opacity-[0.13]"
    >
      <svg
        width="210"
        height="130"
        viewBox="0 0 220 136"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="overflow-visible"
      >
        <defs>
          <linearGradient id="hudPadBody" x1="20" y1="20" x2="200" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.14" />
            <stop offset="50%" stopColor="#0D1017" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.16" />
          </linearGradient>
          <linearGradient id="hudPadStroke" x1="20" y1="20" x2="200" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="55%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>

        {/* Mira HUD de fundo */}
        <path
          d="M14 24V12H26M206 24V12H194M14 112V124H26M206 112V124H194"
          stroke="#38BDF8"
          strokeOpacity="0.35"
          strokeWidth="1.5"
          strokeLinecap="square"
        />

        {/* Botões L1/R1 */}
        <rect x="44" y="20" width="34" height="8" rx="4" stroke="#38BDF8" strokeOpacity="0.5" strokeWidth="1.5" />
        <rect x="142" y="20" width="34" height="8" rx="4" stroke="#8B5CF6" strokeOpacity="0.5" strokeWidth="1.5" />

        {/* Corpo principal do controle */}
        <path
          d="M66 30H154C174 30 190 44 195 66L201 94C204 109 193 121 178 119C168 118 160 111 155 102L147 90C143 85 137 82 130 82H90C83 82 77 85 73 90L65 102C60 111 52 118 42 119C27 121 16 109 19 94L25 66C30 44 46 30 66 30Z"
          fill="url(#hudPadBody)"
          stroke="url(#hudPadStroke)"
          strokeWidth="1.8"
        />

        {/* D-Pad pixelado */}
        <path
          d="M57 52H67V60H75V70H67V78H57V70H49V60H57V52Z"
          fill="#06070A"
          stroke="#38BDF8"
          strokeWidth="1.6"
        />

        {/* Analógicos */}
        <circle cx="88" cy="76" r="10" fill="#06070A" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
        <circle cx="88" cy="76" r="4" fill="#38BDF8" fillOpacity="0.55" />
        <circle cx="132" cy="76" r="10" fill="#06070A" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
        <circle cx="132" cy="76" r="4" fill="#8B5CF6" fillOpacity="0.55" />

        {/* Botões centrais HUD */}
        <rect x="96" y="49" width="10" height="4" rx="2" fill="rgba(255,255,255,0.28)" />
        <rect x="114" y="49" width="10" height="4" rx="2" fill="rgba(255,255,255,0.28)" />
        <rect x="104" y="59" width="12" height="5" rx="2" fill="#38BDF8" fillOpacity="0.45" />

        {/* Botões de ação (A/B/X/Y) estáticos */}
        <circle
          cx="158"
          cy="52"
          r="5.5"
          fill="#06070A"
          stroke="#38BDF8"
          strokeWidth="1.6"
        />
        <circle
          cx="172"
          cy="64"
          r="5.5"
          fill="#06070A"
          stroke="#8B5CF6"
          strokeWidth="1.6"
        />
        <circle
          cx="158"
          cy="76"
          r="5.5"
          fill="#06070A"
          stroke="#10B981"
          strokeWidth="1.6"
        />
        <circle
          cx="144"
          cy="64"
          r="5.5"
          fill="#06070A"
          stroke="#F472B6"
          strokeWidth="1.6"
        />
      </svg>
    </div>
  );
}

export function ProfileHeaderCard({
  player,
  activeGame,
  dominantGenre,
  onUpdateProfile,
}: ProfileHeaderCardProps) {
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState(player.displayName);
  const [bio, setBio] = useState(player.bio ?? "");
  const [favoritePlatform, setFavoritePlatform] = useState(
    player.favoritePlatform ?? "PC"
  );
  const [avatarColor, setAvatarColor] = useState<AvatarColor>(
    player.avatarColor
  );
  const [avatarUrl, setAvatarUrl] = useState<string>(player.avatarUrl ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(player.displayName);
    setBio(player.bio ?? "");
    setFavoritePlatform(player.favoritePlatform ?? "PC");
    setAvatarColor(player.avatarColor);
    setAvatarUrl(player.avatarUrl ?? "");
  }, [player]);

  const gradient = AVATAR_GRADIENTS[avatarColor ?? "violet"];
  const genreBadge = dominantGenre ?? player.favoriteGenre;
  const previewAvatarUrl = (editing ? avatarUrl : player.avatarUrl ?? "").trim();

  const handlePhotoFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
      setErrorMessage("Escolha uma imagem PNG, JPG, WEBP ou GIF.");
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMessage("Imagem muito grande. Envie um arquivo de até 350 KB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAvatarUrl(reader.result);
      }
    };
    reader.onerror = () => {
      setErrorMessage("Não foi possível ler o arquivo de imagem.");
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const cleanName = displayName.trim();
    if (!cleanName) {
      setErrorMessage("Informe seu nome de exibição.");
      return;
    }

    setIsSaving(true);
    try {
      await onUpdateProfile({
        displayName: cleanName,
        bio: bio.trim().slice(0, MAX_BIO_LENGTH),
        favoritePlatform,
        avatarColor,
        avatarUrl: avatarUrl.trim() || null,
      });
      setEditing(false);
      setSuccessMessage("Perfil atualizado com sucesso!");
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Não foi possível salvar as alterações do perfil.");
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="hud-panel hud-brackets relative overflow-hidden rounded-sm p-6 sm:p-7 shadow-2xl">
      {activeGame?.coverUrl && (
        <>
          <img
            src={activeGame.coverUrl}
            alt=""
            aria-hidden="true"
            data-testid="profile-ambient-glow"
            className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover blur-3xl opacity-20 saturate-150"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#06070A] via-[#06070A]/75 to-[#06070A]/30"
          />
        </>
      )}

      {/* Desenho de controle HUD estático e translúcido no fundo */}
      <HudGamepadArt />

      <div className="relative z-10 flex flex-wrap items-start justify-between gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
          <div className="relative shrink-0">
            {previewAvatarUrl ? (
              <img
                src={previewAvatarUrl}
                alt={player.displayName}
                data-testid="profile-avatar-image"
                className="h-20 w-20 rounded-sm border-2 border-[#38BDF8]/60 object-cover bg-[#06070A] hud-glow-cyan shadow-lg"
              />
            ) : (
              <div
                className={`font-pixel h-20 w-20 rounded-sm border-2 border-[#38BDF8]/55 bg-gradient-to-br ${gradient} hud-glow-cyan flex items-center justify-center text-2xl font-bold text-white shadow-lg`}
              >
                {getAvatarInitials(player.displayName)}
              </div>
            )}
            <span
              aria-hidden="true"
              className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-[3px] border-2 border-[#06070A] bg-[#10B981]"
            />
          </div>

          <div className="min-w-0 space-y-1.5">
            <p className="font-hud-mono text-[10px] uppercase tracking-widest text-[#38BDF8]">
              [ GAMER CARD // HUD ]
            </p>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="font-pixel text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100">
                {player.displayName}
              </h1>
              <p className="font-hud-mono text-sm text-[#38BDF8]">
                @{player.username}
              </p>
            </div>

            {player.bio && (
              <p className="max-w-xl text-sm leading-relaxed text-zinc-300">
                {player.bio}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1.5">
              {player.favoritePlatform && (
                <span className="font-hud-mono rounded-md border border-[#38BDF8]/35 bg-[#06070A]/80 px-2.5 py-1 text-[11px] font-semibold text-[#38BDF8]">
                  [ {player.favoritePlatform.toUpperCase()} ]
                </span>
              )}
              {genreBadge && (
                <span className="font-hud-mono rounded-md border border-[#8B5CF6]/40 bg-[#06070A]/80 px-2.5 py-1 text-[11px] font-semibold text-[#8B5CF6]">
                  [ {genreBadge.toUpperCase()} ]
                </span>
              )}
              {activeGame && activeGame.status === "jogando-agora" && (
                <span className="font-hud-mono max-w-xs truncate rounded-md border border-[#10B981]/40 bg-[#10B981]/10 px-2.5 py-1 text-[11px] font-semibold text-[#10B981]">
                  [ JOGANDO: {activeGame.title.toUpperCase()} ]
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setErrorMessage(null);
            setSuccessMessage(null);
            setEditing((v) => !v);
          }}
          className="font-hud-mono inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#06070A]/90 px-3.5 py-2 text-xs font-medium text-zinc-200 transition-all hover:border-[#38BDF8]/60 hover:text-white active:scale-[0.98]"
        >
          {editing ? (
            <>
              <X className="h-3.5 w-3.5" />
              <span>Fechar editor</span>
            </>
          ) : (
            <>
              <Pencil className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>Editar perfil</span>
            </>
          )}
        </button>
      </div>

      {successMessage && !editing && (
        <div
          role="status"
          className="relative z-10 mt-4 flex items-center gap-2 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-3.5 py-2.5 text-xs font-medium text-[#10B981]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <AnimatePresence>
        {editing && (
          <motion.form
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="relative z-10 mt-6 space-y-4 rounded-xl border border-white/[0.08] bg-[#06070A]/90 p-5 text-xs backdrop-blur-md"
            onSubmit={handleSubmit}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <span className="font-hud-mono text-[11px] uppercase tracking-widest text-[#38BDF8]">
                [ CONFIGURAÇÕES DO PERFIL ]
              </span>
              <span className="font-hud-mono text-[10px] text-zinc-400">
                Foto • Nome • Bio • Plataforma
              </span>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Foto de Perfil (Upload ou URL) */}
            <div className="rounded-xl border border-white/[0.08] bg-[#0D1017] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-hud-mono flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-zinc-300">
                  <Camera className="h-3.5 w-3.5 text-[#38BDF8]" />
                  Foto do perfil
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="font-hud-mono inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-2.5 py-1 text-[11px] font-semibold text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/25 hover:text-white">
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
                      onClick={() => setAvatarUrl("")}
                      className="font-hud-mono inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#06070A] px-2.5 py-1 text-[11px] text-zinc-400 hover:border-rose-500/40 hover:text-rose-200"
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
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder={
                  avatarUrl.startsWith("data:")
                    ? "Foto carregada do dispositivo (ou cole uma URL https://...)"
                    : "Ou cole a URL de uma imagem (https://...)"
                }
                className="w-full rounded-lg bg-[#06070A] border border-white/[0.08] px-3 py-2 text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Nome de exibição (editável) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-display-name"
                  className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400"
                >
                  Nome de exibição
                </label>
                <input
                  id="profile-display-name"
                  aria-label="Nome de exibição"
                  type="text"
                  maxLength={60}
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Seu nome"
                  className="w-full rounded-lg bg-[#0D1017] border border-white/[0.08] px-3 py-2 text-zinc-100 focus:border-[#38BDF8]/60 focus:outline-none"
                />
              </div>

              {/* Nickname único (bloqueado / somente leitura) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-username-locked"
                  className="font-hud-mono flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-500"
                >
                  <Lock className="h-3 w-3" />
                  <span>Nickname único</span>
                </label>
                <input
                  id="profile-username-locked"
                  aria-label="Nickname único"
                  type="text"
                  value={`@${player.username}`}
                  disabled
                  readOnly
                  className="font-hud-mono w-full cursor-not-allowed rounded-lg bg-[#0D1017]/50 border border-white/[0.06] px-3 py-2 text-zinc-500"
                />
                <p className="text-[10px] text-zinc-500">
                  Nickname único — não pode ser alterado.
                </p>
              </div>
            </div>

            {/* Descrição / Bio */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="profile-bio"
                  className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400"
                >
                  Descrição
                </label>
                <span className="font-hud-mono text-[10px] text-zinc-500 tabular-nums">
                  {bio.length}/{MAX_BIO_LENGTH}
                </span>
              </div>
              <textarea
                id="profile-bio"
                aria-label="Descrição"
                rows={2}
                maxLength={MAX_BIO_LENGTH}
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, MAX_BIO_LENGTH))}
                placeholder="Conte brevemente sobre os jogos de campanha que você curte..."
                className="w-full resize-none rounded-lg bg-[#0D1017] border border-white/[0.08] px-3 py-2 text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Plataforma */}
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-platform"
                  className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400"
                >
                  Plataforma principal
                </label>
                <select
                  id="profile-platform"
                  aria-label="Plataforma"
                  value={favoritePlatform}
                  onChange={(e) => setFavoritePlatform(e.target.value)}
                  className="w-full rounded-lg bg-[#0D1017] border border-white/[0.08] px-3 py-2 text-zinc-100 focus:border-[#38BDF8]/60 focus:outline-none"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              {/* Cor do destaque */}
              <div className="space-y-1.5">
                <span className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400">
                  Cor do avatar
                </span>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {COLORS.map((c) => {
                    const selected = avatarColor === c.value;
                    return (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => setAvatarColor(c.value)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-all ${
                          selected
                            ? "border-[#38BDF8] bg-[#38BDF8]/15 text-white"
                            : "border-white/[0.08] bg-[#0D1017] text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        <span className={`h-2.5 w-2.5 rounded-sm ${c.swatch}`} />
                        <span>{c.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg border border-white/[0.08] bg-[#0D1017] px-4 py-2 text-xs font-medium text-zinc-300 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-lg border border-[#38BDF8]/50 bg-[#38BDF8]/20 hover:bg-[#38BDF8]/30 px-4 py-2 text-xs font-semibold text-white transition-colors hud-glow-cyan disabled:opacity-60"
              >
                {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isSaving ? "Salvando..." : "Salvar alterações"}</span>
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </section>
  );
}
