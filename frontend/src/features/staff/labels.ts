import type { UserRole } from "../../shared/lib/roles";
import type { SanctionKind } from "./api";

export const ROLE_LABEL: Record<UserRole, string> = {
  Player: "Jogador",
  Contributor: "Contribuidor",
  Moderator: "Moderador",
  Admin: "Admin",
  Owner: "Dono",
};

export const ROLE_COLOR: Record<UserRole, string> = {
  Player: "#A1A1AA",
  Contributor: "#34D399",
  Moderator: "#38BDF8",
  Admin: "#C4B5FD",
  Owner: "#FBBF24",
};

export const SANCTION_LABEL: Record<SanctionKind, string> = {
  Warning: "Advertido",
  Silence: "Silenciado",
  Block: "Bloqueado",
  Ban: "Banido",
};

export const SANCTION_BG: Record<SanctionKind, string> = {
  Warning: "bg-yellow-300",
  Silence: "bg-amber-400",
  Block: "bg-orange-500",
  Ban: "bg-rose-500",
};

/** O "Sistema" não é uma conta: aparece sem o @. */
export const authorName = (username: string) => (username === "Sistema" ? username : `@${username}`);
