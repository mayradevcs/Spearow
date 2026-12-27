export type UserRole = "Player" | "Contributor" | "Moderator" | "Admin" | "Owner";

const ORDER: UserRole[] = ["Player", "Contributor", "Moderator", "Admin", "Owner"];

/** Só decide o que mostrar: quem autoriza é sempre o servidor. */
export function hasRole(role: UserRole | undefined, minimum: UserRole): boolean {
  return ORDER.indexOf(role ?? "Player") >= ORDER.indexOf(minimum);
}
