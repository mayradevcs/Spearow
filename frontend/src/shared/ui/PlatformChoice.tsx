import type { ReactNode } from "react";
import { PlatformIcon } from "./PlatformIcon";

/** Botão de escolha única, igual em toda a ficha e nas janelas da estante. */
export function ChoiceButton({
  checked,
  disabled,
  onClick,
  children,
}: {
  checked: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      disabled={disabled}
      onClick={onClick}
      className={`hud-cut-sm font-hud-mono inline-flex h-8 items-center gap-2 px-3 text-xs transition-colors duration-200 disabled:opacity-40 ${
        checked ? "bg-[#8B5CF6]/30 font-semibold text-white" : "bg-[#1a2030] text-zinc-300 enabled:hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

/** A pergunta "onde você joga?", feita quando o jogo sai de "Quero Jogar". */
export function PlatformChoice({
  options,
  value,
  onChange,
  label = "Selecionar plataforma",
}: {
  options: string[];
  value: string;
  onChange: (platform: string) => void;
  label?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((platform) => (
        <ChoiceButton
          key={platform}
          checked={value.trim().toLowerCase() === platform.trim().toLowerCase()}
          onClick={() => onChange(platform)}
        >
          <PlatformIcon platform={platform} className="h-4 w-4 shrink-0" />
          {platform}
        </ChoiceButton>
      ))}
    </div>
  );
}
