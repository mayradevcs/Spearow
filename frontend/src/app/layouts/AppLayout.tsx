import { Suspense } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "../AuthContext";
import { ROUTES } from "../routes/paths";
import {
  WorkspaceUiProvider,
  useWorkspaceUi,
} from "../providers/WorkspaceUiContext";
import { AuthModal } from "../../features/auth";
import { GameDossierModal } from "../../features/catalog/components/GameDossierModal";
import { CommandPalette } from "../../features/games";
import { NotificationsBell } from "../../features/notifications/components/NotificationsBell";
import { useProfileQuery } from "../../features/profile/api/profileApi";
import { LogSessionModal } from "../../features/sessions";
import {
  useShelfMutations,
  useShelfQuery,
} from "../../features/shelf/hooks/useShelfWorkspace";
import { WarningDialog } from "../../features/staff/components/WarningDialog";
import { hasRole } from "../../shared/lib/roles";
import { Shell } from "./Shell";
import { findOnShelf } from "../../shared/lib/findOnShelf";
import { Notice } from "../../shared/ui/Notice";

function AppLayoutShell() {
  const location = useLocation();
  const { isAuthenticated, isInitializing, logout, openAuthModal } = useAuth();
  const { activePlayer, profileQuery } = useProfileQuery();
  const { shelf } = useShelfQuery();
  const { handleAddToShelf } = useShelfMutations();
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    paletteInspectGame,
    setPaletteInspectGame,
    quickLogEntry,
    clearQuickLog,
  } = useWorkspaceUi();

  const needsOnboardingRedirect =
    isAuthenticated &&
    !isInitializing &&
    profileQuery.data?.onboardingCompletedAtUtc === null &&
    location.pathname !== ROUTES.ONBOARDING;

  if (needsOnboardingRedirect) {
    return <Navigate to={ROUTES.ONBOARDING} replace />;
  }

  return (
    <>
      <Shell
        player={isAuthenticated ? activePlayer : null}
        isAuthenticated={isAuthenticated}
        isInitializing={isInitializing}
        onOpenLogin={() => openAuthModal("login")}
        onOpenRegister={() => openAuthModal("register")}
        onLogout={logout}
        showStaffPanel={hasRole(profileQuery.data?.role, "Moderator")}
        notificationsSlot={isAuthenticated ? <NotificationsBell /> : undefined}
        onOpenCommandPalette={
          isAuthenticated ? () => setCommandPaletteOpen(true) : undefined
        }
      >
        <Suspense fallback={null}>
          <Outlet />
        </Suspense>
        <Notice />
      </Shell>

      {isAuthenticated && (
        <>
          <CommandPalette
            open={commandPaletteOpen}
            onOpenChange={setCommandPaletteOpen}
            shelf={shelf}
            onSelectGame={(game) => {
              setCommandPaletteOpen(false);
              setPaletteInspectGame(game);
            }}
          />

          <GameDossierModal
            game={paletteInspectGame}
            shelfEntry={
              paletteInspectGame
                ? findOnShelf(shelf, paletteInspectGame)
                : undefined
            }
            onClose={() => setPaletteInspectGame(null)}
            onAddToShelf={handleAddToShelf}
          />

          <LogSessionModal
            entry={quickLogEntry}
            open={Boolean(quickLogEntry)}
            onOpenChange={(nextOpen) => {
              if (!nextOpen) {
                clearQuickLog();
              }
            }}
          />
        </>
      )}

      <AuthModal />
      {isAuthenticated && profileQuery.data?.warnings?.[0] && (
        <WarningDialog
          key={profileQuery.data.warnings[0].id}
          warning={profileQuery.data.warnings[0]}
        />
      )}
    </>
  );
}

export function AppLayout() {
  return (
    <WorkspaceUiProvider>
      <AppLayoutShell />
    </WorkspaceUiProvider>
  );
}
