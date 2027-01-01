import { Gamepad2 } from "lucide-react";

export interface ProfileFavoritePlatformTagProps {
  favoritePlatform?: string | null;
}

export function ProfileFavoritePlatformTag({
  favoritePlatform,
}: ProfileFavoritePlatformTagProps) {
  const platform = favoritePlatform?.trim() || null;

  if (!platform) return null;

  return (
    <div
      data-testid="favorite-platform-card"
      className="inline-flex flex-wrap items-center gap-x-1.5 rounded-sm bg-[#38BDF8]/10 px-2.5 py-1 text-xs text-slate-300"
    >
      <Gamepad2 className="h-3 w-3 shrink-0 text-[#7DD3FC]" />
      <span>Plataforma favorita:</span>
      <span data-testid="profile-primary-platform-badge" className="font-semibold text-[#7DD3FC]">
        {platform}
      </span>
    </div>
  );
}
