export type UserRole = "Player" | "Contributor" | "Moderator" | "Admin" | "Owner";

const ORDER: UserRole[] = ["Player", "Contributor", "Moderator", "Admin", "Owner"];

export function hasRole(role: UserRole | undefined, minimum: UserRole): boolean {
  return ORDER.indexOf(role ?? "Player") >= ORDER.indexOf(minimum);
}
