interface StaffAvatarProps {
  username: string;
  avatarUrl: string | null;
  color: string;
  large?: boolean;
}

export function StaffAvatar({ username, avatarUrl, color, large }: StaffAvatarProps) {
  const size = large ? "h-20 w-20 text-3xl" : "h-11 w-11 text-lg";
  return avatarUrl ? (
    <img src={avatarUrl} alt="" className={`hud-cut-sm shrink-0 object-cover ${size}`} />
  ) : (
    <span
      aria-hidden
      className={`hud-cut-sm font-hud-mono flex shrink-0 items-center justify-center font-bold uppercase text-[#0B0F17] ${size}`}
      style={{ background: color }}
    >
      {username[0]}
    </span>
  );
}
