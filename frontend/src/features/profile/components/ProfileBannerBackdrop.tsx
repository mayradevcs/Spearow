import hudGamepadImg from "../../../assets/hud-gamepad.webp";
import type { BannerStyle, ShelfEntryDto } from "../../../shared/api/types";
import type { ProfileThemeSpec } from "../lib/profileThemes";

export interface ProfileBannerBackdropProps {
  bannerStyle: BannerStyle;
  theme: ProfileThemeSpec;
  activeGame: ShelfEntryDto | null;
  compact?: boolean;
  includeTestIds?: boolean;
}

export function ProfileBannerBackdrop({
  bannerStyle,
  theme,
  activeGame,
  compact = false,
  includeTestIds = false,
}: ProfileBannerBackdropProps) {
  const showCoverGlow = Boolean(activeGame?.coverUrl) && bannerStyle !== "minimal";

  return (
    <>
      {/* Linha de energia HUD no topo do card */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${theme.topBarGradient}`}
      />

      {/* Aura radial baseada na cor do tema */}
      {bannerStyle !== "minimal" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ backgroundImage: theme.radialAura }}
        />
      )}

      {/* Ambient Cover Glow da capa do jogo ativo */}
      {showCoverGlow && activeGame?.coverUrl && (
        <>
          <img
            src={activeGame.coverUrl}
            alt=""
            aria-hidden="true"
            data-testid={includeTestIds ? "profile-ambient-glow" : undefined}
            className={`pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover blur-3xl saturate-150 ${
              bannerStyle === "ambient" ? "opacity-20" : "opacity-10"
            }`}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#06070A] via-[#06070A]/75 to-[#06070A]/30"
          />
        </>
      )}

      {/* Texturas exclusivas por estilo de banner */}
      {bannerStyle === "cyber-grid" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage: `linear-gradient(to right, ${theme.hex}18 1px, transparent 1px), linear-gradient(to bottom, ${theme.hex}18 1px, transparent 1px)`,
            backgroundSize: compact ? "18px 18px" : "26px 26px",
          }}
        />
      )}

      {bannerStyle === "nebula" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(circle at 75% 20%, ${theme.hex}30, transparent 48%), radial-gradient(circle at 25% 85%, rgba(56, 189, 248, 0.16), transparent 50%)`,
          }}
        />
      )}

      {bannerStyle === "scanlines" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, rgba(255,255,255,0.035) 0px, rgba(255,255,255,0.035) 1px, transparent 1px, transparent 4px)",
          }}
        />
      )}

      {/* PNG de controle do usuário preservado no banner */}
      <div
        data-testid={includeTestIds ? "profile-gamepad-art" : undefined}
        aria-hidden="true"
        className={
          compact
            ? "pointer-events-none flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 -rotate-6 select-none opacity-30 mix-blend-screen"
            : "pointer-events-none hidden md:flex items-center justify-center absolute right-4 lg:right-6 top-1/2 -translate-y-1/2 -rotate-6 select-none opacity-30 mix-blend-screen"
        }
      >
        <img
          src={hudGamepadImg}
          alt=""
          aria-hidden="true"
          className={
            compact
              ? "w-32 sm:w-40 h-auto object-contain"
              : "w-72 lg:w-[340px] h-auto object-contain"
          }
        />
      </div>
    </>
  );
}
