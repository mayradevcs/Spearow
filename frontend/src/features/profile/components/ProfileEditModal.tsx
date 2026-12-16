import {
  useEffect,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  Camera,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Gamepad2,
  Loader2,
  Lock,
  Palette,
  RotateCcw,
  Settings,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ApiError } from "../../../shared/api/apiClient";
import type {
  AvatarColor,
  BannerStyle,
  PlayerProfileDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import {
  formatAccountDateTimePtBr,
  getAvatarInitials,
} from "../../../shared/lib/formatters";
import { normalizeCanonicalPlatform } from "../../../shared/constants/platforms";
import {
  BANNER_STYLE_OPTIONS,
  GAMER_TITLE_PRESETS,
  PROFILE_PLATFORMS,
  PROFILE_THEME_LIST,
  resolveBannerStyle,
  resolveProfileTheme,
} from "../lib/profileThemes";
import { ProfileBannerBackdrop } from "./ProfileBannerBackdrop";

const MAX_BIO_LENGTH = 280;
const MAX_GAMER_TITLE_LENGTH = 36;
const MAX_UPLOAD_BYTES = 350 * 1024;

export interface UpdateProfilePayload {
  displayName: string;
  bio: string;
  favoritePlatform: string;
  avatarColor: AvatarColor;
  avatarUrl: string | null;
  isPublicProfile?: boolean;
  gamerTitle?: string | null;
  bannerStyle?: BannerStyle;
}

export interface ProfileEditModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  player: PlayerProfileDto;
  activeGame: ShelfEntryDto | null;
  dominantGenre: string | null;
  onSave: (payload: UpdateProfilePayload) => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
  onSaved?: () => void;
}

export function ProfileEditModal({
  open,
  onOpenChange,
  player,
  activeGame,
  dominantGenre,
  onSave,
  onDeleteAccount,
  onSaved,
}: ProfileEditModalProps) {
  const [displayName, setDisplayName] = useState(player.displayName);
  const [bio, setBio] = useState(player.bio ?? "");
  const [favoritePlatform, setFavoritePlatform] = useState<string>(
    normalizeCanonicalPlatform(player.favoritePlatform) ?? "PC"
  );
  const [avatarColor, setAvatarColor] = useState<AvatarColor>(
    player.avatarColor
  );
  const [avatarUrl, setAvatarUrl] = useState<string>(player.avatarUrl ?? "");
  const [gamerTitle, setGamerTitle] = useState<string>(player.gamerTitle ?? "");
  const [bannerStyle, setBannerStyle] = useState<BannerStyle>(
    resolveBannerStyle(player.bannerStyle)
  );
  const [isPublicProfile, setIsPublicProfile] = useState<boolean>(
    player.isPublicProfile
  );
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [accountSectionOpen, setAccountSectionOpen] = useState(false);
  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState("");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const resetFormFromPlayer = () => {
    setDisplayName(player.displayName);
    setBio(player.bio ?? "");
    setFavoritePlatform(
      normalizeCanonicalPlatform(player.favoritePlatform) ?? "PC"
    );
    setAvatarColor(player.avatarColor);
    setAvatarUrl(player.avatarUrl ?? "");
    setGamerTitle(player.gamerTitle ?? "");
    setBannerStyle(resolveBannerStyle(player.bannerStyle));
    setIsPublicProfile(player.isPublicProfile);
    setErrorMessage(null);
    setAccountSectionOpen(false);
    setDeleteStep(0);
    setDeleteConfirmInput("");
    setIsDeletingAccount(false);
    setDeleteError(null);
  };

  useEffect(() => {
    if (open) {
      resetFormFromPlayer();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, player]);

  const theme = resolveProfileTheme(avatarColor);
  const previewAvatarUrl = avatarUrl.trim();
  const previewName = displayName.trim() || player.displayName;
  const genreBadge = dominantGenre ?? player.favoriteGenre;

  const isDirty =
    displayName.trim() !== player.displayName ||
    bio.trim() !== (player.bio ?? "") ||
    favoritePlatform !== (player.favoritePlatform ?? "PC") ||
    avatarColor !== player.avatarColor ||
    (avatarUrl.trim() || null) !== (player.avatarUrl ?? null) ||
    (gamerTitle.trim() || null) !== (player.gamerTitle ?? null) ||
    bannerStyle !== resolveBannerStyle(player.bannerStyle) ||
    isPublicProfile !== player.isPublicProfile;

  const processImageFile = (file: File) => {
    setErrorMessage(null);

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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanName = displayName.trim();
    if (!cleanName) {
      setErrorMessage("Informe seu nome de exibição.");
      return;
    }

    setIsSaving(true);
    try {
      const payload: UpdateProfilePayload = {
        displayName: cleanName,
        bio: bio.trim().slice(0, MAX_BIO_LENGTH),
        favoritePlatform,
        avatarColor,
        avatarUrl: avatarUrl.trim() || null,
        isPublicProfile,
        gamerTitle: gamerTitle.trim().slice(0, MAX_GAMER_TITLE_LENGTH) || null,
        bannerStyle,
      };
      await onSave(payload);
      onOpenChange(false);
      onSaved?.();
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

  const handleConfirmDeleteAccount = async () => {
    if (!onDeleteAccount) return;
    if (
      deleteConfirmInput.trim().toLowerCase() !== player.username.toLowerCase()
    ) {
      return;
    }

    setDeleteError(null);
    setIsDeletingAccount(true);
    try {
      await onDeleteAccount();
      setDeleteStep(0);
      onOpenChange(false);
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Não foi possível excluir a conta. Tente novamente."
      );
    } finally {
      setIsDeletingAccount(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm"
              />
            </Dialog.Overlay>

            <Dialog.Content asChild>
              <motion.div
                initial={{ opacity: 0, scale: 0.97, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: 12 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                className="hud-panel hud-brackets fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100%-1.5rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-sm shadow-2xl focus:outline-none"
              >
                {/* Header do Modal */}
                <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#06070A]/90 px-5 py-3.5">
                  <div>
                    <p className="font-hud-mono text-[10px] uppercase tracking-widest text-[#38BDF8]">
                      [ PERSONALIZAÇÃO // GAMER CARD ]
                    </p>
                    <Dialog.Title className="font-pixel text-lg font-bold text-zinc-100">
                      Editar Perfil
                    </Dialog.Title>
                    <Dialog.Description className="sr-only">
                      Personalize foto, tema, estilo do banner, título de
                      jogador, bio e plataforma do seu perfil.
                    </Dialog.Description>
                  </div>

                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Fechar editor"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-white/[0.08] bg-[#0D1017] text-zinc-400 transition-colors hover:border-white/20 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>

                {/* Corpo rolável */}
                <form
                  onSubmit={handleSubmit}
                  className="flex flex-1 flex-col overflow-hidden"
                >
                  <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
                    {/* Live Preview do Gamer Card */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-zinc-400">
                          <Sparkles className="h-3 w-3 text-[#38BDF8]" />
                          Preview ao vivo
                        </span>
                        <span className="font-hud-mono text-[10px] text-zinc-500">
                          {isPublicProfile ? "Perfil Público" : "Perfil Privado"}
                        </span>
                      </div>

                      <div
                        data-testid="profile-editor-preview"
                        className="hud-panel relative overflow-hidden rounded-sm p-4"
                      >
                        <ProfileBannerBackdrop
                          bannerStyle={bannerStyle}
                          theme={theme}
                          activeGame={activeGame}
                          compact
                        />

                        <div className="relative z-10 flex items-center gap-4">
                          <div className="relative shrink-0">
                            {previewAvatarUrl ? (
                              <img
                                src={previewAvatarUrl}
                                alt={previewName}
                                className={`h-14 w-14 rounded-sm border-2 ${theme.avatarBorder} object-cover bg-[#06070A] shadow-md`}
                              />
                            ) : (
                              <div
                                className={`font-pixel flex h-14 w-14 items-center justify-center rounded-sm border-2 ${theme.avatarBorder} bg-gradient-to-br ${theme.avatarGradient} text-lg font-bold text-white shadow-md`}
                              >
                                {getAvatarInitials(previewName)}
                              </div>
                            )}
                            <span
                              aria-hidden="true"
                              className="absolute -bottom-1 -right-1 h-3 w-3 rounded-[2px] border-2 border-[#06070A] bg-[#10B981]"
                            />
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-pixel truncate text-lg font-bold text-zinc-100">
                                {previewName}
                              </p>
                              <span
                                className={`font-hud-mono text-xs ${theme.accentText}`}
                              >
                                @{player.username}
                              </span>
                            </div>

                            {gamerTitle.trim() && (
                              <p
                                className={`font-hud-mono inline-block rounded-sm border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${theme.accentBadge}`}
                              >
                                {gamerTitle.trim()}
                              </p>
                            )}

                            {bio.trim() && (
                              <p className="line-clamp-1 max-w-md text-[11px] text-zinc-300">
                                {bio.trim()}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <span
                                className={`font-hud-mono rounded-sm border px-2 py-0.5 text-[10px] font-semibold ${theme.accentBadge}`}
                              >
                                [ {favoritePlatform.toUpperCase()} ]
                              </span>
                              {genreBadge && (
                                <span className="font-hud-mono rounded-sm border border-white/[0.12] bg-[#06070A]/80 px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
                                  [ {genreBadge.toUpperCase()} ]
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {errorMessage && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-sm border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
                      >
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                        <span>{errorMessage}</span>
                      </div>
                    )}

                    {/* Grid 2 colunas: Aparência (Esq) + Identidade (Dir) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {/* Coluna Esquerda: Foto, Tema, Banner, Privacidade */}
                      <div className="space-y-4">
                        {/* Foto de Perfil com Drag & Drop + URL */}
                        <div
                          onDragOver={(e) => {
                            e.preventDefault();
                            setIsDraggingFile(true);
                          }}
                          onDragLeave={() => setIsDraggingFile(false)}
                          onDrop={handleDrop}
                          className={`rounded-sm border p-3.5 space-y-3 transition-colors ${
                            isDraggingFile
                              ? "border-[#38BDF8] bg-[#38BDF8]/10"
                              : "border-white/[0.08] bg-[#06070A]/75"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-hud-mono flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-300">
                              <Camera className="h-3.5 w-3.5 text-[#38BDF8]" />
                              Avatar do jogador
                            </span>
                            <div className="flex items-center gap-1.5">
                              <label className="font-hud-mono inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-2.5 py-1 text-[10px] font-semibold text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/25 hover:text-white">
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
                                  className="font-hud-mono inline-flex items-center gap-1 rounded-sm border border-white/[0.08] bg-[#0D1017] px-2 py-1 text-[10px] text-zinc-400 hover:border-rose-500/40 hover:text-rose-200"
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
                                ? "Foto carregada do dispositivo (ou cole URL https://...)"
                                : "Arraste uma imagem ou cole URL (https://...)"
                            }
                            className="w-full rounded-sm bg-[#0D1017] border border-white/[0.08] px-3 py-2 text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
                          />
                        </div>

                        {/* Cor do Tema HUD */}
                        <div className="rounded-sm border border-white/[0.08] bg-[#06070A]/75 p-3.5 space-y-2.5">
                          <span className="font-hud-mono flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-300">
                            <Palette className="h-3.5 w-3.5 text-[#8B5CF6]" />
                            Cor do tema HUD
                          </span>
                          <div className="grid grid-cols-3 gap-2">
                            {PROFILE_THEME_LIST.map((option) => {
                              const selected = avatarColor === option.value;
                              return (
                                <button
                                  key={option.value}
                                  type="button"
                                  aria-pressed={selected}
                                  onClick={() => setAvatarColor(option.value)}
                                  className={`flex items-center justify-between rounded-sm border px-2.5 py-2 text-[11px] font-medium transition-all ${
                                    selected
                                      ? "border-white/40 bg-white/[0.08] text-white"
                                      : "border-white/[0.08] bg-[#0D1017] text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                                  }`}
                                >
                                  <span className="flex items-center gap-1.5">
                                    <span
                                      className={`h-2.5 w-2.5 rounded-[2px] ${option.swatch}`}
                                    />
                                    <span>{option.label}</span>
                                  </span>
                                  {selected && (
                                    <Check className="h-3 w-3 text-[#38BDF8]" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Estilo do Banner */}
                        <div className="rounded-sm border border-white/[0.08] bg-[#06070A]/75 p-3.5 space-y-2.5">
                          <span className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-300">
                            Estilo do fundo do banner
                          </span>
                          <div className="grid grid-cols-1 gap-1.5">
                            {BANNER_STYLE_OPTIONS.map((styleOpt) => {
                              const selected = bannerStyle === styleOpt.value;
                              return (
                                <button
                                  key={styleOpt.value}
                                  type="button"
                                  aria-pressed={selected}
                                  onClick={() => setBannerStyle(styleOpt.value)}
                                  className={`flex items-center justify-between rounded-sm border px-3 py-2 text-left transition-all ${
                                    selected
                                      ? "border-[#38BDF8]/60 bg-[#38BDF8]/12 text-white"
                                      : "border-white/[0.08] bg-[#0D1017] text-zinc-300 hover:border-white/20"
                                  }`}
                                >
                                  <div>
                                    <p className="font-hud-mono text-[11px] font-semibold">
                                      {styleOpt.label}
                                    </p>
                                    <p className="text-[10px] text-zinc-400">
                                      {styleOpt.description}
                                    </p>
                                  </div>
                                  {selected && (
                                    <Check className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Privacidade */}
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isPublicProfile}
                          onClick={() => setIsPublicProfile((v) => !v)}
                          className="flex w-full items-center justify-between rounded-sm border border-white/[0.08] bg-[#06070A]/75 px-3.5 py-3 text-left transition-colors hover:border-white/20"
                        >
                          <div className="flex items-center gap-2.5">
                            {isPublicProfile ? (
                              <Eye className="h-4 w-4 text-[#10B981]" />
                            ) : (
                              <EyeOff className="h-4 w-4 text-zinc-400" />
                            )}
                            <div>
                              <p className="font-hud-mono text-[11px] font-semibold text-zinc-100">
                                {isPublicProfile
                                  ? "Perfil Público"
                                  : "Perfil Privado"}
                              </p>
                              <p className="text-[10px] text-zinc-400">
                                {isPublicProfile
                                  ? "Visível para amigos e comunidade"
                                  : "Oculto na descoberta da comunidade"}
                              </p>
                            </div>
                          </div>
                          <span
                            aria-hidden="true"
                            className={`inline-flex h-5 w-9 items-center rounded-sm border p-0.5 transition-colors ${
                              isPublicProfile
                                ? "border-[#10B981]/60 bg-[#10B981]/25 justify-end"
                                : "border-white/15 bg-[#0D1017] justify-start"
                            }`}
                          >
                            <span
                              className={`h-3.5 w-3.5 rounded-[1px] ${
                                isPublicProfile ? "bg-[#10B981]" : "bg-zinc-500"
                              }`}
                            />
                          </span>
                        </button>
                      </div>

                      {/* Coluna Direita: Nome, Nick, Título, Bio, Plataforma */}
                      <div className="space-y-4">
                        {/* Nome de exibição */}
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
                            className="w-full rounded-sm bg-[#06070A] border border-white/[0.1] px-3 py-2 text-zinc-100 focus:border-[#38BDF8]/60 focus:outline-none"
                          />
                        </div>

                        {/* Nickname único (bloqueado) */}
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
                            className="font-hud-mono w-full cursor-not-allowed rounded-sm bg-[#06070A]/50 border border-white/[0.06] px-3 py-2 text-zinc-500"
                          />
                          <p className="text-[10px] text-zinc-500">
                            Identificador permanente da sua conta.
                          </p>
                        </div>

                        {/* Título / Tag de Jogador */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <label
                              htmlFor="profile-gamer-title"
                              className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400"
                            >
                              Título de jogador
                            </label>
                            <span className="font-hud-mono text-[10px] text-zinc-500 tabular-nums">
                              {gamerTitle.length}/{MAX_GAMER_TITLE_LENGTH}
                            </span>
                          </div>
                          <input
                            id="profile-gamer-title"
                            aria-label="Título de jogador"
                            type="text"
                            maxLength={MAX_GAMER_TITLE_LENGTH}
                            value={gamerTitle}
                            onChange={(e) =>
                              setGamerTitle(
                                e.target.value.slice(0, MAX_GAMER_TITLE_LENGTH)
                              )
                            }
                            placeholder="Ex: Caçador de Campanhas"
                            className="w-full rounded-sm bg-[#06070A] border border-white/[0.1] px-3 py-2 text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
                          />
                          <div className="flex flex-wrap gap-1.5">
                            {GAMER_TITLE_PRESETS.map((preset) => {
                              const active = gamerTitle.trim() === preset;
                              return (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() =>
                                    setGamerTitle(active ? "" : preset)
                                  }
                                  className={`font-hud-mono rounded-sm border px-2 py-0.5 text-[10px] transition-colors ${
                                    active
                                      ? "border-[#8B5CF6]/60 bg-[#8B5CF6]/20 text-white"
                                      : "border-white/[0.08] bg-[#06070A] text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                                  }`}
                                >
                                  {preset}
                                </button>
                              );
                            })}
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
                            rows={3}
                            maxLength={MAX_BIO_LENGTH}
                            value={bio}
                            onChange={(e) =>
                              setBio(e.target.value.slice(0, MAX_BIO_LENGTH))
                            }
                            placeholder="Conte brevemente sobre os jogos de campanha que você curte..."
                            className="w-full resize-none rounded-sm bg-[#06070A] border border-white/[0.1] px-3 py-2 text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
                          />
                        </div>

                        {/* Plataforma principal (Chips interativos + Select acessível) */}
                        <div className="space-y-2">
                          <label
                            htmlFor="profile-platform"
                            className="font-hud-mono flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-400"
                          >
                            <Gamepad2 className="h-3.5 w-3.5 text-[#38BDF8]" />
                            Plataforma principal
                          </label>
                          <div className="flex flex-wrap gap-1.5">
                            {PROFILE_PLATFORMS.map((platform) => {
                              const selected = favoritePlatform === platform;
                              return (
                                <button
                                  key={platform}
                                  type="button"
                                  onClick={() => setFavoritePlatform(platform)}
                                  className={`font-hud-mono rounded-sm border px-2.5 py-1 text-[10px] font-medium transition-colors ${
                                    selected
                                      ? "border-[#38BDF8]/65 bg-[#38BDF8]/20 text-white"
                                      : "border-white/[0.08] bg-[#06070A] text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                                  }`}
                                >
                                  {platform}
                                </button>
                              );
                            })}
                          </div>
                          <select
                            id="profile-platform"
                            aria-label="Plataforma"
                            value={favoritePlatform}
                            onChange={(e) => setFavoritePlatform(e.target.value)}
                            className="w-full rounded-sm bg-[#06070A] border border-white/[0.08] px-3 py-1.5 text-[11px] text-zinc-200 focus:border-[#38BDF8]/60 focus:outline-none"
                          >
                            {PROFILE_PLATFORMS.map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Aba Expansível: Configurações da Conta & Exclusão */}
                    <div className="rounded-sm border border-white/[0.08] bg-[#06070A]/80">
                      <button
                        type="button"
                        aria-expanded={accountSectionOpen}
                        onClick={() => setAccountSectionOpen((v) => !v)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.03]"
                      >
                        <span className="flex items-center gap-2.5">
                          <Settings className="h-4 w-4 text-zinc-400" />
                          <span>
                            <span className="font-hud-mono block text-[11px] font-semibold uppercase tracking-wider text-zinc-100">
                              Configurações da conta
                            </span>
                            <span className="block text-[10px] text-zinc-400">
                              Histórico de acesso privado e exclusão definitiva
                              da conta
                            </span>
                          </span>
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 ${
                            accountSectionOpen ? "rotate-180 text-[#38BDF8]" : ""
                          }`}
                        />
                      </button>

                      {accountSectionOpen && (
                        <div className="space-y-4 border-t border-white/[0.08] p-4">
                          {/* Informações privadas visíveis apenas para o dono */}
                          <div className="rounded-sm border border-white/[0.08] bg-[#0D1017] p-3.5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-300">
                                <CalendarClock className="h-3.5 w-3.5 text-[#38BDF8]" />
                                <span>Informações privadas da conta</span>
                              </span>
                              <span className="font-hud-mono rounded-sm border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 text-[9px] uppercase tracking-wider text-[#7DD3FC]">
                                Visível apenas para você
                              </span>
                            </div>

                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                              <div className="rounded-sm border border-white/[0.06] bg-[#06070A] px-3 py-2">
                                <span className="font-hud-mono block text-[9px] uppercase tracking-wider text-zinc-500">
                                  E-mail da conta
                                </span>
                                <span className="mt-0.5 block truncate text-[11px] font-medium text-zinc-200">
                                  {player.email || "—"}
                                </span>
                              </div>
                              <div className="rounded-sm border border-white/[0.06] bg-[#06070A] px-3 py-2">
                                <span className="font-hud-mono block text-[9px] uppercase tracking-wider text-zinc-500">
                                  Conta criada em
                                </span>
                                <span
                                  data-testid="account-created-at"
                                  className="font-hud-mono mt-0.5 block text-[11px] font-medium text-zinc-200 tabular-nums"
                                >
                                  {formatAccountDateTimePtBr(player.createdAt)}
                                </span>
                              </div>
                              <div className="rounded-sm border border-white/[0.06] bg-[#06070A] px-3 py-2">
                                <span className="font-hud-mono block text-[9px] uppercase tracking-wider text-zinc-500">
                                  Último acesso
                                </span>
                                <span
                                  data-testid="account-last-login"
                                  className="font-hud-mono mt-0.5 block text-[11px] font-medium text-zinc-200 tabular-nums"
                                >
                                  {formatAccountDateTimePtBr(player.lastLoginAt)}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Zona de Perigo: Exclusão definitiva */}
                          <div className="rounded-sm border border-rose-500/35 bg-rose-500/[0.06] p-3.5 space-y-2.5">
                            <div className="flex items-center gap-2 text-xs font-semibold text-rose-200">
                              <ShieldAlert className="h-4 w-4 text-rose-400" />
                              <span>Zona de perigo — Excluir conta</span>
                            </div>
                            <p className="text-[11px] leading-relaxed text-zinc-300">
                              Ao excluir sua conta, você apaga{" "}
                              <strong className="text-white">TUDO</strong>{" "}
                              permanentemente: seu perfil, todos os jogos
                              registrados na estante, todas as sessões, notas de
                              checkpoint e amizades.{" "}
                              <strong className="text-rose-200">
                                Esta operação não tem reversão.
                              </strong>
                            </p>
                            <div className="pt-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteConfirmInput("");
                                  setDeleteStep(1);
                                }}
                                className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-rose-500/60 bg-rose-500/15 px-3 py-1.5 text-[11px] font-semibold text-rose-200 transition-colors hover:bg-rose-500/25 hover:text-white"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Excluir minha conta</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Footer fixo do Modal */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-[#06070A]/95 px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      {isDirty ? (
                        <>
                          <span className="h-2 w-2 rounded-none bg-amber-400" />
                          <span className="font-hud-mono text-[10px] uppercase tracking-wider text-amber-300">
                            Alterações não salvas
                          </span>
                          <button
                            type="button"
                            onClick={resetFormFromPlayer}
                            className="font-hud-mono ml-1 inline-flex items-center gap-1 rounded-sm border border-white/[0.08] px-2 py-0.5 text-[10px] text-zinc-400 hover:text-zinc-100"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Restaurar</span>
                          </button>
                        </>
                      ) : (
                        <span className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-500">
                          Tudo salvo
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenChange(false)}
                        className="rounded-sm border border-white/[0.08] bg-[#0D1017] px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:text-white"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={isSaving}
                        className="hud-cut-sm inline-flex items-center gap-2 border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#38BDF8]/30 hud-glow-cyan disabled:opacity-60"
                      >
                        {isSaving && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        <span>
                          {isSaving ? "Salvando..." : "Salvar alterações"}
                        </span>
                      </button>
                    </div>
                  </div>
                </form>

                {/* Fluxo de 2 Alertas Seguidos para Exclusão Definitiva */}
                {deleteStep > 0 && (
                  <div
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby="delete-account-alert-title"
                    className="absolute inset-0 z-30 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
                  >
                    <div className="hud-panel hud-brackets w-full max-w-md rounded-sm border border-rose-500/45 bg-[#090B10] p-5 shadow-2xl space-y-4">
                      {deleteStep === 1 ? (
                        <>
                          <div className="space-y-2">
                            <p className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-rose-300">
                              <AlertTriangle className="h-3 w-3" />
                              <span>ALERTA 1 DE 2 // AÇÃO IRREVERSÍVEL</span>
                            </p>
                            <h3
                              id="delete-account-alert-title"
                              className="font-pixel text-xl font-bold text-zinc-100"
                            >
                              Tem certeza que deseja excluir sua conta?
                            </h3>
                            <p className="text-xs leading-relaxed text-zinc-300">
                              Ao continuar,{" "}
                              <strong className="text-white">
                                todos os seus dados serão apagados para sempre
                              </strong>
                              :
                            </p>
                          </div>

                          <ul className="space-y-1.5 rounded-sm border border-white/[0.08] bg-[#06070A] p-3 text-xs text-zinc-300">
                            <li>• Seu perfil, e-mail e @{player.username}</li>
                            <li>• Todos os jogos registrados na sua estante</li>
                            <li>
                              • Todas as suas sessões e notas de checkpoint
                            </li>
                            <li>• Suas conexões de amigos e histórico no site</li>
                          </ul>

                          <p className="rounded-sm border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200">
                            Esta ação apaga TUDO e não tem reversão.
                          </p>

                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setDeleteStep(0)}
                              className="rounded-sm border border-white/[0.1] bg-[#0D1017] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:text-white"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteStep(2)}
                              className="font-hud-mono rounded-sm border border-rose-500/60 bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/30"
                            >
                              Continuar para confirmação final
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="space-y-2">
                            <p className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-rose-200">
                              <ShieldAlert className="h-3 w-3" />
                              <span>ALERTA 2 DE 2 // CONFIRMAÇÃO FINAL</span>
                            </p>
                            <h3
                              id="delete-account-alert-title"
                              className="font-pixel text-xl font-bold text-white"
                            >
                              Confirmar exclusão definitiva de TUDO
                            </h3>
                            <p className="text-xs leading-relaxed text-zinc-300">
                              Último aviso: após confirmar, sua conta, todos os
                              jogos registrados e todas as sessões serão
                              destruídos imediatamente e não poderão ser
                              recuperados.
                            </p>
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor="confirm-delete-username"
                              className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400"
                            >
                              Digite{" "}
                              <strong className="text-rose-200">
                                {player.username}
                              </strong>{" "}
                              para confirmar:
                            </label>
                            <input
                              id="confirm-delete-username"
                              aria-label="Confirme seu username para excluir"
                              type="text"
                              value={deleteConfirmInput}
                              onChange={(e) =>
                                setDeleteConfirmInput(e.target.value)
                              }
                              placeholder={player.username}
                              disabled={isDeletingAccount}
                              className="font-hud-mono w-full rounded-sm border border-rose-500/40 bg-[#06070A] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-rose-400 focus:outline-none"
                            />
                          </div>

                          {deleteError && (
                            <p
                              role="alert"
                              className="rounded-sm border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
                            >
                              {deleteError}
                            </p>
                          )}

                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              disabled={isDeletingAccount}
                              onClick={() => setDeleteStep(1)}
                              className="rounded-sm border border-white/[0.1] bg-[#0D1017] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:text-white disabled:opacity-50"
                            >
                              Voltar
                            </button>
                            <button
                              type="button"
                              disabled={
                                isDeletingAccount ||
                                !onDeleteAccount ||
                                deleteConfirmInput.trim().toLowerCase() !==
                                  player.username.toLowerCase()
                              }
                              onClick={() => void handleConfirmDeleteAccount()}
                              className="font-hud-mono inline-flex items-center gap-1.5 rounded-sm border border-rose-500/70 bg-rose-600/80 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              {isDeletingAccount && (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              )}
                              <span>
                                {isDeletingAccount
                                  ? "Apagando tudo..."
                                  : "Sim, apagar tudo permanentemente"}
                              </span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
