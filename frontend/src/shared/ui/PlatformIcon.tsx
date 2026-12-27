import { Gamepad, Gamepad2, Monitor } from "lucide-react";

/* Desenhos copiados: Tabler (MIT), Simple Icons (CC0) e Iconoven (MIT); o cartucho e o 3DS são desenhos próprios. */
const DRAWINGS = {
  dualScreen: { viewBox: "2.5 1 19 22", kind: "custom", body: '<g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="9" rx="1.5"/><rect x="4" y="13" width="16" height="9" rx="1.5"/><path d="M8 5h8v3H8zM10 15.5h4v4h-4zM7 16.5v2M6 17.5h2M17 17.5h.01"/></g>' },
  cartridge: { viewBox: "0 0 24 24", kind: "stroke", body: '<path d="M4 2h16v17h-2v3H6v-3H4z"/><path d="M10 5h7v9h-7z"/><path d="M6.5 5h1M6.5 7.5h1M6.5 10h1M6.5 12.5h1M6.5 15h1"/><path d="M12.5 16.5h2l-1 1.5z"/>' },
  playstation: { viewBox: "0 0 24 24", kind: "filled", body: '<path d="M8.984 2.596v17.547l3.915 1.261V6.688c0-.69.304-1.151.794-.991.636.18.76.814.76 1.505v5.875c2.441 1.193 4.362-.002 4.362-3.152 0-3.237-1.126-4.675-4.438-5.827-1.307-.448-3.728-1.186-5.39-1.502zm4.656 16.241l6.296-2.275c.715-.258.826-.625.246-.818-.586-.192-1.637-.139-2.357.123l-4.205 1.5V14.98l.24-.085s1.201-.42 2.913-.615c1.696-.18 3.785.03 5.437.661 1.848.601 2.04 1.472 1.576 2.072-.465.6-1.622 1.036-1.622 1.036l-8.544 3.107V18.86zM1.807 18.6c-1.9-.545-2.214-1.668-1.352-2.32.801-.586 2.16-1.052 2.16-1.052l5.615-2.013v2.313L4.205 17c-.705.271-.825.632-.239.826.586.195 1.637.15 2.343-.12L8.247 17v2.074c-.12.03-.256.044-.39.073-1.939.331-3.996.196-6.038-.479z"/>' },
  xbox: { viewBox: "0 0 24 24", kind: "stroke", body: '<path stroke="none" d="M0 0h24v24H0z" fill="none" /> <path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" /> <path d="M6.5 5c7.72 2.266 10.037 7.597 12.5 12.5" /> <path d="M17.5 5c-7.72 2.266 -10.037 7.597 -12.5 12.5" />' },
  nintendoSwitch: { viewBox: "0 0 24 24", kind: "stroke", body: '<path stroke="none" d="M0 0h24v24H0z" fill="none" /> <path d="M10 20v-16h-3a4 4 0 0 0 -4 4v8a4 4 0 0 0 4 4h3" /> <path d="M14 20v-16h3a4 4 0 0 1 4 4v8a4 4 0 0 1 -4 4h-3" /> <path d="M16.5 15.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" fill="currentColor" /> <path d="M5.5 8.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" fill="currentColor" />' },
  android: { viewBox: "0 0 24 24", kind: "stroke", body: '<path stroke="none" d="M0 0h24v24H0z" fill="none" /> <path d="M4 10l0 6" /> <path d="M20 10l0 6" /> <path d="M7 9h10v8a1 1 0 0 1 -1 1h-8a1 1 0 0 1 -1 -1v-8a5 5 0 0 1 10 0" /> <path d="M8 3l1 2" /> <path d="M16 3l-1 2" /> <path d="M9 18l0 3" /> <path d="M15 18l0 3" />' },
  handheld: { viewBox: "3.5 2 17 20", kind: "custom", body: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path stroke-width="1.5" d="M7 2.75h10a2 2 0 0 1 2 2v12.5a4 4 0 0 1-4 4H7a2 2 0 0 1-2-2V4.75a2 2 0 0 1 2-2"/><rect width="9" height="6.25" x="7.5" y="5.25" stroke-width="1.5" rx="1"/><path stroke-width="1.5" d="M7.75 15.75h3m-1.5-1.5v3"/><path stroke-width="2" d="M14 16.75h.01m2.24-2h.01"/></g>' },
} as const;

const ATTRIBUTES = {
  filled: { fill: "currentColor" },
  stroke: { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" },
  custom: {},
} as const;

const BRAND_ICONS: Record<string, keyof typeof DRAWINGS> = {
  PS5: "playstation",
  PS4: "playstation",
  PS3: "playstation",
  PS2: "playstation",
  PSP: "playstation",
  "PS Vita": "playstation",
  "Xbox Series": "xbox",
  "Xbox One": "xbox",
  "Xbox 360": "xbox",
  "Switch 2": "nintendoSwitch",
  Switch: "nintendoSwitch",
  "Portátil": "handheld",
  Mobile: "android",
  "3DS": "dualScreen",
  DS: "dualScreen",
  "Retrô": "cartridge",
};

const LUCIDE_ICONS: Record<string, typeof Monitor> = {
  PC: Monitor,
  Emulador: Gamepad,
};

export function PlatformIcon({ platform, className }: { platform: string; className: string }) {
  const brand = BRAND_ICONS[platform];
  if (brand) {
    const { viewBox, kind, body } = DRAWINGS[brand];
    return <svg aria-hidden="true" viewBox={viewBox} className={className} {...ATTRIBUTES[kind]} dangerouslySetInnerHTML={{ __html: body }} />;
  }
  const Icon = LUCIDE_ICONS[platform] ?? Gamepad2;
  return <Icon aria-hidden="true" className={className} />;
}
