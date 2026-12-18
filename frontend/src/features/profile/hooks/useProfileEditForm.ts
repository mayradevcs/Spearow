import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError } from "../../../shared/api/apiClient";
import type {
  AvatarColor,
  PlayerProfileDto,
} from "../../../shared/api/types";
import { normalizeCanonicalPlatform } from "../../../shared/constants/platforms";
import { resolveProfileTheme } from "../lib/profileThemes";
import {
  MAX_BIO_LENGTH,
  MAX_GAMER_TITLE_LENGTH,
} from "../components/ProfileIdentityFields";
import type { UpdateProfilePayload } from "../components/ProfileEditModal";

interface UseProfileEditFormParams {
  open: boolean;
  player: PlayerProfileDto;
  dominantGenre: string | null;
  onSave: (payload: UpdateProfilePayload) => Promise<void>;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}

export function useProfileEditForm({
  open,
  player,
  dominantGenre,
  onSave,
  onOpenChange,
  onSaved,
}: UseProfileEditFormParams) {
  const initialPlatform =
    normalizeCanonicalPlatform(player.favoritePlatform) ?? "PC";

  const [displayName, setDisplayName] = useState(player.displayName);
  const [bio, setBio] = useState(player.bio ?? "");
  const [favoritePlatform, setFavoritePlatform] =
    useState<string>(initialPlatform);
  const [avatarColor, setAvatarColor] = useState<AvatarColor>(
    player.avatarColor
  );
  const [avatarUrl, setAvatarUrl] = useState<string>(player.avatarUrl ?? "");
  const [gamerTitle, setGamerTitle] = useState<string>(player.gamerTitle ?? "");
  const [isPublicProfile, setIsPublicProfile] = useState<boolean>(
    player.isPublicProfile
  );
  const [ownedPlatforms, setOwnedPlatforms] = useState<string[]>(
    player.ownedPlatforms ?? []
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const resetFormFromPlayer = useCallback(() => {
    setDisplayName(player.displayName);
    setBio(player.bio ?? "");
    setFavoritePlatform(
      normalizeCanonicalPlatform(player.favoritePlatform) ?? "PC"
    );
    setAvatarColor(player.avatarColor);
    setAvatarUrl(player.avatarUrl ?? "");
    setGamerTitle(player.gamerTitle ?? "");
    setIsPublicProfile(player.isPublicProfile);
    setOwnedPlatforms(player.ownedPlatforms ?? []);
    setErrorMessage(null);
  }, [player]);

  useEffect(() => {
    if (open) {
      resetFormFromPlayer();
    }
  }, [open, resetFormFromPlayer]);

  const theme = resolveProfileTheme(avatarColor);
  const previewAvatarUrl = avatarUrl.trim();
  const previewName = displayName.trim() || player.displayName;
  const genreBadge = dominantGenre ?? player.favoriteGenre;

  const isDirty =
    displayName.trim() !== player.displayName ||
    bio.trim() !== (player.bio ?? "") ||
    favoritePlatform !== initialPlatform ||
    avatarColor !== player.avatarColor ||
    (avatarUrl.trim() || null) !== (player.avatarUrl ?? null) ||
    (gamerTitle.trim() || null) !== (player.gamerTitle ?? null) ||
    isPublicProfile !== player.isPublicProfile ||
    JSON.stringify(ownedPlatforms) !== JSON.stringify(player.ownedPlatforms ?? []);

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
      await onSave({
        displayName: cleanName,
        bio: bio.trim().slice(0, MAX_BIO_LENGTH),
        favoritePlatform,
        avatarColor,
        avatarUrl: avatarUrl.trim() || null,
        isPublicProfile,
        gamerTitle: gamerTitle.trim().slice(0, MAX_GAMER_TITLE_LENGTH) || null,
        ownedPlatforms,
      });
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Não foi possível salvar as alterações do perfil."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return {
    displayName,
    setDisplayName,
    bio,
    setBio,
    favoritePlatform,
    setFavoritePlatform,
    avatarColor,
    setAvatarColor,
    avatarUrl,
    setAvatarUrl,
    gamerTitle,
    setGamerTitle,
    isPublicProfile,
    togglePublicProfile: () => setIsPublicProfile((v) => !v),
    ownedPlatforms,
    toggleOwnedPlatform: (platform: string) =>
      setOwnedPlatforms((prev) =>
        prev.includes(platform)
          ? prev.filter((item) => item !== platform)
          : [...prev, platform]
      ),
    isSaving,
    errorMessage,
    setErrorMessage,
    theme,
    previewAvatarUrl,
    previewName,
    genreBadge,
    isDirty,
    resetFormFromPlayer,
    handleSubmit,
  };
}
