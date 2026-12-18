import { Navigate, Outlet } from "react-router";
import { useAuth } from "../AuthContext";
import { useProfileQuery } from "../../features/profile/api/profileApi";
import { HudBootLoader } from "../../shared/ui/HudBootLoader";
import { buildLoginRedirectPath } from "./paths";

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
    return <HudBootLoader />;
  }

  if (!isAuthenticated || (requirePlayer && !activePlayer)) {
    return <Navigate to={buildLoginRedirectPath(returnTo)} replace />;
  }

  return <Outlet />;
}
