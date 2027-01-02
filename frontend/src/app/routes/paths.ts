export const ROUTES = {
  HOME: "/",
  ONBOARDING: "/onboarding",
  SHELF: "/estante",
  SHELF_STATUS: "/estante/:statusSlug",
  SHELF_DEFAULT: "/estante/jogando-agora",
  CATALOG: "/catalogo",
  PROFILE: "/perfil",
  PUBLIC_PROFILE: "/perfil/:username",
  FEED: "/feed",
  PRIVACY: "/privacidade",
  SETTINGS: "/configuracoes",
  STAFF: "/painel",
  LOGIN: "/login",
  REGISTER: "/register",
  CONFIRM_EMAIL: "/confirm-email",
  FORGOT_PASSWORD: "/esqueci-senha",
} as const;

export function buildShelfPath(statusSlug: string): string {
  return `${ROUTES.SHELF}/${statusSlug}`;
}

export function buildProfilePath(username: string): string {
  return `/perfil/${encodeURIComponent(username)}`;
}

export function buildLoginRedirectPath(returnTo: string): string {
  return `${ROUTES.LOGIN}?returnTo=${returnTo}`;
}
