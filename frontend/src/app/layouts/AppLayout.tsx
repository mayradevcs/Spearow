import { Outlet } from "react-router";
import { useAuth } from "../AuthContext";
import {
  WorkspaceUiProvider,
  useWorkspaceUi,
} from "../providers/WorkspaceUiContext";
import { AuthModal } from "../../features/auth";
import { GameDossierModal } from "../../features/catalog/components/GameDossierModal";
import { CommandPalette } from "../../features/games";
import { useProfileQuery } from "../../features/profile/api/profileApi";
import { LogSessionModal } from "../../features/sessions";
import {
  useShelfMutations,
  useShelfQuery,
} from "../../features/shelf/hooks/useShelfWorkspace";
import { HudBootLoader } from "../../shared/ui/HudBootLoader";
import { Shell } from "./Shell";

function AppLayoutShell() {
  const { isAuthenticated, logout, openAuthModal } = useAuth();
  const { activePlayer } = useProfileQuery();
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

  return (
    <>
      <Shell
        player={isAuthenticated ? activePlayer : null}
        isAuthenticated={isAuthenticated}
        onOpenLogin={() => openAuthModal("login")}
        onOpenRegister={() => openAuthModal("register")}
        onLogout={logout}
        onOpenCommandPalette={
          isAuthenticated ? () => setCommandPaletteOpen(true) : undefined
        }
      >
        <Outlet />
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
                ? shelf.find(
                    (entry) =>
                      entry.gameId === paletteInspectGame.id ||
                      (entry.igdbId !== undefined &&
                        paletteInspectGame.igdbId > 0 &&
                        entry.igdbId === paletteInspectGame.igdbId)
                  )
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
    </>
  );
}

export function AppLayout() {
  const { isInitializing } = useAuth();

  if (isInitializing) {
    return <HudBootLoader />;
  }

  return (
    <WorkspaceUiProvider>
      <AppLayoutShell />
    </WorkspaceUiProvider>
  );
}
