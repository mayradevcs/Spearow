import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError } from "../../../shared/api/apiClient";
import type { PlayerProfileDto } from "../../../shared/api/types";
import { normalizeProfilePlatform } from "../../../shared/constants/platforms";
import { MAX_BIO_LENGTH } from "../components/ProfileIdentityFields";
import type { UpdateProfilePayload } from "../components/ProfileEditModal";

interface UseProfileEditFormParams {
  open: boolean;
  player: PlayerProfileDto;
  onSave: (payload: UpdateProfilePayload) => Promise<void>;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}

export function useProfileEditForm({
  open,
  player,
  onSave,
  onOpenChange,
  onSaved,
}: UseProfileEditFormParams) {
  const initialPlatform =
    normalizeProfilePlatform(player.favoritePlatform) ?? "PC";

  const [displayName, setDisplayName] = useState(player.displayName);
  const [bio, setBio] = useState(player.bio ?? "");
  const [favoritePlatform, setFavoritePlatform] =
    useState<string>(initialPlatform);
  const [avatarUrl, setAvatarUrl] = useState<string>(player.avatarUrl ?? "");
  const [ownedPlatforms, setOwnedPlatforms] = useState<string[]>(
    player.ownedPlatforms ?? []
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const resetFormFromPlayer = useCallback(() => {
    setDisplayName(player.displayName);
    setBio(player.bio ?? "");
    setFavoritePlatform(
      normalizeProfilePlatform(player.favoritePlatform) ?? "PC"
    );
    setAvatarUrl(player.avatarUrl ?? "");
    setOwnedPlatforms(player.ownedPlatforms ?? []);
    setErrorMessage(null);
  }, [player]);

  // Só na abertura: um refetch do perfil não pode apagar o que está sendo digitado.
  useEffect(() => {
    if (open) {
      resetFormFromPlayer();
    }
  }, [open]);

  const isDirty =
    displayName.trim() !== player.displayName ||
    bio.trim() !== (player.bio ?? "") ||
    favoritePlatform !== initialPlatform ||
    (avatarUrl.trim() || null) !== (player.avatarUrl ?? null) ||
    JSON.stringify(ownedPlatforms) !== JSON.stringify(player.ownedPlatforms ?? []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanName = displayName.trim();
    if (!cleanName) {
      setErrorMessage("Informe seu nome de exibição.");
      return;
    }

    const cleanAvatarUrl = avatarUrl.trim();
    if (/^http:/i.test(cleanAvatarUrl)) {
      setErrorMessage("Use uma URL de foto que comece com https://.");
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        displayName: cleanName,
        bio: bio.trim().slice(0, MAX_BIO_LENGTH),
        favoritePlatform,
        avatarUrl: cleanAvatarUrl || null,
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
    avatarUrl,
    setAvatarUrl,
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
    isDirty,
    resetFormFromPlayer,
    handleSubmit,
  };
}
