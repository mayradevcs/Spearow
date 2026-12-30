import { lazy, type ComponentType } from "react";

function lazyPage<M extends Record<K, ComponentType<any>>, K extends string>(load: () => Promise<M>, name: K) {
  return lazy(() => load().then((module) => ({ default: module[name] as M[K] })));
}

export const AuthPage = lazyPage(() => import("../../features/auth/components/AuthPage"), "AuthPage");
export const CatalogPage = lazyPage(() => import("../../features/catalog/CatalogPage"), "CatalogPage");
export const ConfirmEmailPage = lazyPage(() => import("../../features/auth/components/ConfirmEmailPage"), "ConfirmEmailPage");
export const FeedPage = lazyPage(() => import("../../features/feed/components/FeedPage"), "FeedPage");
export const ForgotPasswordPage = lazyPage(() => import("../../features/auth/components/ForgotPasswordPage"), "ForgotPasswordPage");
export const OnboardingPage = lazyPage(() => import("../../features/onboarding/OnboardingPage"), "OnboardingPage");
export const PrivacyPage = lazyPage(() => import("../../features/privacy/PrivacyPage"), "PrivacyPage");
export const ProfilePage = lazyPage(() => import("../../features/profile/ProfilePage"), "ProfilePage");
export const PublicProfilePage = lazyPage(() => import("../../features/profile/PublicProfilePage"), "PublicProfilePage");
export const SettingsPage = lazyPage(() => import("../../features/settings/SettingsPage"), "SettingsPage");
export const ShelfPage = lazyPage(() => import("../../features/shelf/ShelfPage"), "ShelfPage");
export const StaffPage = lazyPage(() => import("../../features/staff/StaffPage"), "StaffPage");
