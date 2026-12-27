import { Check, Gamepad2, Lock } from "lucide-react";
import { PROFILE_PLATFORMS } from "../../../shared/constants/platforms";

export const MAX_BIO_LENGTH = 280;

export interface ProfileIdentityFieldsProps {
  username: string;
  displayName: string;
  onChangeDisplayName: (next: string) => void;
  bio: string;
  onChangeBio: (next: string) => void;
  favoritePlatform: string;
  onChangeFavoritePlatform: (next: string) => void;
  ownedPlatforms: string[];
  onToggleOwnedPlatform: (platform: string) => void;
}

export function ProfileIdentityFields({
  username,
  displayName,
  onChangeDisplayName,
  bio,
  onChangeBio,
  favoritePlatform,
  onChangeFavoritePlatform,
  ownedPlatforms,
  onToggleOwnedPlatform,
}: ProfileIdentityFieldsProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="profile-display-name"
          className="block text-xs text-zinc-400"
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
          onChange={(e) => onChangeDisplayName(e.target.value)}
          placeholder="Seu nome"
          className="w-full rounded-sm bg-[#0B0F17] border border-white/[0.1] px-3 py-2 text-zinc-100 focus:border-[#38BDF8]/60 focus:outline-none"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="profile-username-locked"
          className="flex items-center gap-1 text-xs text-zinc-500"
        >
          <Lock className="h-3 w-3" />
          <span>Nickname único</span>
        </label>
        <input
          id="profile-username-locked"
          aria-label="Nickname único"
          type="text"
          value={`@${username}`}
          disabled
          readOnly
          className="w-full cursor-not-allowed rounded-sm bg-[#0B0F17]/50 border border-white/[0.06] px-3 py-2 text-zinc-500"
        />
        <p className="text-xs text-zinc-500">
          Identificador permanente da sua conta.
        </p>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="profile-bio"
            className="text-xs text-zinc-400"
          >
            Descrição
          </label>
          <span className="text-xs text-zinc-500 tabular-nums">
            {bio.length}/{MAX_BIO_LENGTH}
          </span>
        </div>
        <textarea
          id="profile-bio"
          aria-label="Descrição"
          rows={3}
          maxLength={MAX_BIO_LENGTH}
          value={bio}
          onChange={(e) => onChangeBio(e.target.value.slice(0, MAX_BIO_LENGTH))}
          placeholder="Conte brevemente sobre os jogos de campanha que você curte..."
          className="w-full resize-none rounded-sm bg-[#0B0F17] border border-white/[0.1] px-3 py-2 text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
        />
      </div>

      <div className="rounded-sm border border-white/[0.08] bg-[#0B0F17]/75 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="profile-favorite-platform"
            className="flex items-center gap-1.5 text-xs text-zinc-300"
          >
            <Gamepad2 className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>Plataformas</span>
          </label>

          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-400">
              Principal:
            </span>
            <select
              id="profile-favorite-platform"
              aria-label="Plataforma principal"
              value={favoritePlatform}
              onChange={(e) => onChangeFavoritePlatform(e.target.value)}
              className="rounded-sm border border-[#38BDF8]/40 bg-[#111622] px-2.5 py-1 text-[0.6875rem] font-semibold text-white focus:border-[#38BDF8] focus:outline-none"
            >
              {PROFILE_PLATFORMS.map((platform) => (
                <option key={platform} value={platform}>
                  {platform}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs text-zinc-400">
            Selecione as outras plataformas do seu setup:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {PROFILE_PLATFORMS.filter((p) => p !== favoritePlatform).map(
              (platform) => {
                const active = ownedPlatforms.includes(platform);
                return (
                  <button
                    key={platform}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onToggleOwnedPlatform(platform)}
                    className={`inline-flex items-center gap-1 rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? "border-[#10B981]/60 bg-[#10B981]/15 text-[#6EE7B7]"
                        : "border-white/[0.08] bg-[#111622] text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                    }`}
                  >
                    {active && <Check className="h-3 w-3 shrink-0" />}
                    <span>{platform}</span>
                  </button>
                );
              }
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
