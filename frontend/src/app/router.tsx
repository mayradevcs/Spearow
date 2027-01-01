import { Navigate, Route, Routes } from "react-router";
import { AppLayout } from "./layouts/AppLayout";
import { OnboardingGuard, RequireAuth } from "./routes/AuthGuard";
import {
  AuthPage,
  ConfirmEmailPage,
  FeedPage,
  ForgotPasswordPage,
  PrivacyPage,
} from "./routes/lazyPages";
import { ROUTES } from "./routes/paths";
import {
  CatalogRoute,
  HomeOrLandingRoute,
  OnboardingRoute,
  ProfileRoute,
  PublicProfileRoute,
  SettingsRoute,
  ShelfRoute,
  StaffRoute,
} from "./routes/RouteViews";

export function AppRouter() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path={ROUTES.HOME} element={<HomeOrLandingRoute />} />

        <Route element={<OnboardingGuard />}>
          <Route path={ROUTES.ONBOARDING} element={<OnboardingRoute />} />
        </Route>

        <Route element={<RequireAuth returnTo={ROUTES.SHELF_DEFAULT} />}>
          <Route path={ROUTES.SHELF} element={<ShelfRoute />} />
          <Route path={ROUTES.SHELF_STATUS} element={<ShelfRoute />} />
        </Route>

        <Route path={ROUTES.CATALOG} element={<CatalogRoute />} />

        <Route element={<RequireAuth returnTo={ROUTES.PROFILE} requirePlayer />}>
          <Route path={ROUTES.PROFILE} element={<ProfileRoute />} />
        </Route>

        <Route
          element={<RequireAuth returnTo={ROUTES.SETTINGS} requirePlayer />}
        >
          <Route path={ROUTES.SETTINGS} element={<SettingsRoute />} />
        </Route>

        <Route element={<RequireAuth returnTo={ROUTES.STAFF} requirePlayer />}>
          <Route path={ROUTES.STAFF} element={<StaffRoute />} />
        </Route>

        <Route path={ROUTES.PUBLIC_PROFILE} element={<PublicProfileRoute />} />

        <Route element={<RequireAuth returnTo={ROUTES.FEED} />}>
          <Route path={ROUTES.FEED} element={<FeedPage />} />
        </Route>
        <Route path={ROUTES.PRIVACY} element={<PrivacyPage />} />
        <Route path={ROUTES.LOGIN} element={<AuthPage initialMode="login" />} />
        <Route
          path={ROUTES.REGISTER}
          element={<AuthPage initialMode="register" />}
        />
        <Route path={ROUTES.CONFIRM_EMAIL} element={<ConfirmEmailPage />} />
        <Route path={ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
        <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
      </Route>
    </Routes>
  );
}
