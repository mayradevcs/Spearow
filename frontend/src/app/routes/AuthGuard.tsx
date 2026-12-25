import { Navigate, Outlet } from "react-router";
import { useAuth } from "../AuthContext";
import { useProfileQuery } from "../../features/profile/api/profileApi";
import { ROUTES, buildLoginRedirectPath } from "./paths";

interface RequireAuthProps {
  returnTo: string;
  requirePlayer?: boolean;
}

export function RequireAuth({
  returnTo,
  requirePlayer = false,
}: RequireAuthProps) {
  const { isAuthenticated, isInitializing } = useAuth();
  const { activePlayer } = useProfileQuery();

  if (isInitializing) {
    return null;
  }

  if (!isAuthenticated || (requirePlayer && !activePlayer)) {
    return <Navigate to={buildLoginRedirectPath(returnTo)} replace />;
  }

  return <Outlet />;
}

export function OnboardingGuard() {
  const { isAuthenticated, isInitializing } = useAuth();
  const { profileQuery } = useProfileQuery();

  if (isInitializing) {
    return null;
  }

  if (!isAuthenticated) {
    return <Navigate to={buildLoginRedirectPath(ROUTES.ONBOARDING)} replace />;
  }

  if (profileQuery.isPending) {
    return null;
  }

  // Sem o perfil não dá para saber se o onboarding já foi feito.
  if (profileQuery.isError) {
    return <Navigate to={ROUTES.HOME} replace />;
  }

  const completedAt = profileQuery.data?.onboardingCompletedAtUtc;
  if (completedAt !== null && completedAt !== undefined) {
    return <Navigate to={ROUTES.HOME} replace />;
  }

  return <Outlet />;
}
