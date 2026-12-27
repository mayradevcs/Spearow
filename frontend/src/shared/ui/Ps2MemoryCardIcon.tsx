export function Ps2MemoryCardIcon({
  className = "h-4 w-4 shrink-0 text-[#FBBF24]",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M5 3h11l3 3v14a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20V4.5A1.5 1.5 0 0 1 6.5 3Z" />
      <path d="M8.5 5.5v2M11 5.5v2M13.5 5.5v2" />
      <rect x="7.5" y="10" width="9" height="6.5" rx="0.75" />
      <path d="M8.5 19.5v2M12 19.5v2M15.5 19.5v2" />
    </svg>
  );
}
