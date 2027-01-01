import { ArrowRight, Check, Gamepad2, Sparkles, UserRound } from "lucide-react";
import { PROFILE_PLATFORMS } from "../../../shared/constants/platforms";
import { getAvatarInitials } from "../../../shared/lib/formatters";
import { MAX_BIO_LENGTH } from "../../../shared/constants/profile";

const MAX_DISPLAY_NAME_LENGTH = 60;

interface OnboardingSetupStepProps {
  username: string;
  avatarUrl: string | null;
  displayName: string;
  ownedPlatforms: string[];
  favoritePlatform: string | null;
  bio: string;
  isBusy: boolean;
  onChangeDisplayName: (next: string) => void;
  onToggleOwnedPlatform: (platform: string) => void;
  onToggleFavoritePlatform: (platform: string) => void;
  onChangeBio: (next: string) => void;
  onContinue: () => void;
}

export function OnboardingSetupStep({
  username,
  avatarUrl,
  displayName,
  ownedPlatforms,
  favoritePlatform,
  bio,
  isBusy,
  onChangeDisplayName,
  onToggleOwnedPlatform,
  onToggleFavoritePlatform,
  onChangeBio,
  onContinue,
}: OnboardingSetupStepProps) {
  const previewName = displayName.trim() || "Seu Nome";
  const handleLabel = username ? `@${username}` : "@jogador";
  const cleanAvatarUrl = (avatarUrl ?? "").trim();
  const selectedOwnedPlatforms = PROFILE_PLATFORMS.filter((platform) =>
    ownedPlatforms.includes(platform)
  );

  return (
    <div className="mt-6 space-y-6">
      <div className="min-w-0">
        <h2 className="text-lg font-semibold text-zinc-100">Seu setup</h2>
        <p className="mt-1 text-xs text-zinc-400">
          Defina como você aparece no Spearow, escolha suas plataformas e conte
          um pouco sobre você. Tudo é opcional.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/[0.08] bg-[#0B0F17]/80 p-4 sm:p-5 lg:grid-cols-12 lg:items-center">
        <div className="space-y-2.5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="onboarding-display-name"
              className="font-hud-mono inline-flex items-center gap-1.5 text-[0.6875rem] font-medium uppercase tracking-wider text-zinc-300"
            >
              <UserRound className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>Como quer ser chamado</span>
            </label>
            <span className="font-hud-mono text-[0.625rem] tabular-nums text-zinc-500">
              {displayName.length}/{MAX_DISPLAY_NAME_LENGTH}
            </span>
          </div>

          <input
            id="onboarding-display-name"
            type="text"
            maxLength={MAX_DISPLAY_NAME_LENGTH}
            disabled={isBusy}
            value={displayName}
            onChange={(e) =>
              onChangeDisplayName(
                e.target.value.slice(0, MAX_DISPLAY_NAME_LENGTH)
              )
            }
            placeholder="Ex.: Mayra, KratosBR..."
            className="w-full rounded-xl border border-white/10 bg-[#111622] px-3.5 py-2.5 text-sm font-medium text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
          />
          <p className="text-[0.6875rem] text-zinc-500">
            Seu nome de exibição aparece no perfil, na estante e nos cards da
            comunidade.
          </p>
        </div>

        <div className="lg:col-span-7">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-hud-mono inline-flex items-center gap-1.5 text-[0.625rem] uppercase tracking-widest text-zinc-400">
              <Sparkles className="h-3 w-3 text-[#38BDF8]" />
              Cartão de Jogador · Preview ao vivo
            </span>
            <span className="font-hud-mono text-[0.625rem] text-zinc-500">
              HUD Perfil
            </span>
          </div>

          <div className="hud-brackets relative overflow-hidden rounded-xl border border-white/10 bg-[#111622] p-4">
            <div className="relative z-10 flex items-start gap-3.5">
              <div className="relative shrink-0">
                {cleanAvatarUrl ? (
                  <img
                    src={cleanAvatarUrl}
                    alt={previewName}
                    className="h-14 w-14 rounded-xl border border-white/10 bg-[#0B0F17] object-cover"
                  />
                ) : (
                  <div
                    data-testid="onboarding-preview-avatar"
                    className="flex h-14 w-14 items-center justify-center rounded-xl border border-white/10 bg-[#172033] text-lg font-bold text-[#7DD3FC]"
                  >
                    {getAvatarInitials(previewName)}
                  </div>
                )}
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1 -right-1 h-3 w-3 rounded-full border-2 border-[#111622] bg-[#10B981]"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <p className="truncate text-base font-bold text-zinc-100">
                    {previewName}
                  </p>
                  <span className="font-hud-mono text-xs text-[#38BDF8]">
                    {handleLabel}
                  </span>
                </div>

                {bio.trim() ? (
                  <p className="line-clamp-2 text-xs leading-relaxed text-zinc-300">
                    {bio.trim()}
                  </p>
                ) : (
                  <p className="text-xs italic text-zinc-500">
                    Sua bio curta aparecerá aqui...
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {favoritePlatform ? (
                    <span className="font-hud-mono inline-flex items-center gap-1 rounded-md border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-2 py-0.5 text-[0.625rem] font-medium text-[#7DD3FC]">
                      <Gamepad2 className="h-3 w-3" />
                      {favoritePlatform}
                    </span>
                  ) : (
                    <span className="font-hud-mono rounded-md border border-white/[0.08] bg-[#0B0F17]/70 px-2 py-0.5 text-[0.625rem] text-zinc-500">
                      Plataforma principal
                    </span>
                  )}

                  {ownedPlatforms
                    .filter((plat) => plat !== favoritePlatform)
                    .slice(0, 3)
                    .map((plat) => (
                      <span
                        key={`preview-${plat}`}
                        className="font-hud-mono rounded-md border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-2 py-0.5 text-[0.625rem] text-zinc-200"
                      >
                        {plat}
                      </span>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#0B0F17]/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-hud-mono text-[0.6875rem] font-medium uppercase tracking-wider text-zinc-300">
              Onde você joga
            </span>
            <span className="font-hud-mono text-[0.6875rem] text-zinc-500">
              {ownedPlatforms.length}{" "}
              {ownedPlatforms.length === 1 ? "selecionada" : "selecionadas"}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {PROFILE_PLATFORMS.map((platform) => {
              const active = ownedPlatforms.includes(platform);
              return (
                <button
                  key={platform}
                  type="button"
                  aria-pressed={active}
                  disabled={isBusy}
                  onClick={() => onToggleOwnedPlatform(platform)}
                  className={`font-hud-mono inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                    active
                      ? "border-[#10B981]/60 bg-[#10B981]/15 text-[#6EE7B7]"
                      : "border-white/[0.08] bg-[#111622] text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                  <span>{platform}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#0B0F17]/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-hud-mono text-[0.6875rem] font-medium uppercase tracking-wider text-zinc-300">
              Plataforma principal
            </span>
            <span className="font-hud-mono text-[0.6875rem] text-zinc-500">
              Opcional
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {selectedOwnedPlatforms.length === 0 ? (
              <p className="text-xs text-zinc-500">
                Selecione ao menos uma plataforma em &quot;Onde você joga&quot;
                para definir sua principal.
              </p>
            ) : (
              selectedOwnedPlatforms.map((platform) => {
                const active = favoritePlatform === platform;
                return (
                  <button
                    key={`fav-${platform}`}
                    type="button"
                    aria-pressed={active}
                    disabled={isBusy}
                    onClick={() => onToggleFavoritePlatform(platform)}
                    className={`font-hud-mono inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                      active
                        ? "hud-glow-cyan border-[#38BDF8]/55 bg-[#38BDF8]/15 text-[#7DD3FC]"
                        : "border-white/[0.08] bg-[#111622] text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                    }`}
                  >
                    {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                    <span>{platform}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="onboarding-bio"
            className="font-hud-mono text-[0.6875rem] font-medium uppercase tracking-wider text-zinc-300"
          >
            Bio curta
          </label>
          <span className="font-hud-mono text-[0.6875rem] tabular-nums text-zinc-500">
            {bio.length}/{MAX_BIO_LENGTH}
          </span>
        </div>
        <textarea
          id="onboarding-bio"
          rows={3}
          maxLength={MAX_BIO_LENGTH}
          disabled={isBusy}
          value={bio}
          onChange={(e) => onChangeBio(e.target.value.slice(0, MAX_BIO_LENGTH))}
          placeholder="Conte brevemente sobre os jogos de campanha que você curte..."
          className="w-full resize-none rounded-xl border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
        />
      </div>

      <div className="flex justify-end border-t border-white/[0.08] pt-5">
        <button
          type="button"
          disabled={isBusy}
          onClick={onContinue}
          className="hud-glow-violet inline-flex items-center gap-2 rounded-xl border border-[#8B5CF6]/60 bg-[#8B5CF6] px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-[#7C3AED] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span>Continuar</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
