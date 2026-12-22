import { useAuth } from "../AuthContext";
import { useWorkspaceUi } from "../providers/WorkspaceUiContext";
import { CatalogPage } from "../../features/catalog/CatalogPage";
import { useCatalogQueries } from "../../features/catalog/hooks/useCatalogQueries";
import { HomePage } from "../../features/home/HomePage";
import { LandingPage } from "../../features/landing";
import { OnboardingPage } from "../../features/onboarding/OnboardingPage";
import {
  useFriendsQuery,
  useProfileMutations,
  useProfileQuery,
} from "../../features/profile/api/profileApi";
import { ProfilePage } from "../../features/profile/ProfilePage";
import { ShelfPage } from "../../features/shelf";
import {
  useAnalyticsQuery,
  useShelfMutations,
  useShelfQuery,
} from "../../features/shelf/hooks/useShelfWorkspace";

export function HomeOrLandingRoute() {
  const { isAuthenticated, isInitializing, openAuthModal } = useAuth();
  const { activePlayer } = useProfileQuery();
  const { shelf, shelfProgression, isShelfLoading } = useShelfQuery();
  const { analytics } = useAnalyticsQuery();
  const { friends } = useFriendsQuery();
  const { handleRegisterSession, handleMoveStatus, handleCompleteGame } =
    useShelfMutations();
  const { openQuickLogForEntry, setCommandPaletteOpen } = useWorkspaceUi();

  if (isInitializing) {
    return null;
  }

  if (isAuthenticated && activePlayer) {
    return (
      <HomePage
        player={activePlayer}
        shelf={shelf}
        analytics={analytics}
        friends={friends}
        progression={shelfProgression}
        isShelfLoading={isShelfLoading}
        onRegisterSession={handleRegisterSession}
        onStartGame={(id) => handleMoveStatus(id, "jogando-agora")}
        onCompleteGame={handleCompleteGame}
        onOpenLogSession={openQuickLogForEntry}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
      />
    );
  }

  return (
    <LandingPage
      onOpenRegister={() => openAuthModal("register")}
      onOpenLogin={() => openAuthModal("login")}
    />
  );
}

export function ShelfRoute() {
  const { shelf, shelfProgression } = useShelfQuery();
  const { handleCompleteGame } = useShelfMutations();
  const { setCommandPaletteOpen } = useWorkspaceUi();

  return (
    <ShelfPage
      shelf={shelf}
      progression={shelfProgression}
      onCompleteGame={handleCompleteGame}
      onOpenCommandPalette={() => setCommandPaletteOpen(true)}
    />
  );
}

export function CatalogRoute() {
  const { catalog, handleSearchIgdb, handleDiscoverGames } =
    useCatalogQueries();
  const { shelf } = useShelfQuery();
  const { handleAddToShelf } = useShelfMutations();

  return (
    <CatalogPage
      catalog={catalog}
      shelf={shelf}
      onAddToShelf={handleAddToShelf}
      onSearchIgdb={handleSearchIgdb}
      onDiscoverGames={handleDiscoverGames}
    />
  );
}

export function OnboardingRoute() {
  return <OnboardingPage />;
}

export function ProfileRoute() {
  const { activePlayer } = useProfileQuery();
  const { shelf, shelfProgression, isShelfLoading } = useShelfQuery();
  const { analytics } = useAnalyticsQuery();
  const { friends } = useFriendsQuery();
  const { handleUpdateProfile, handleUpdateShowcase, handleToggleFriend } =
    useProfileMutations();
  const { handleMoveStatus, handleCompleteGame } = useShelfMutations();
  const { openQuickLogForEntry } = useWorkspaceUi();

  if (!activePlayer) return null;

  return (
    <ProfilePage
      player={activePlayer}
      shelf={shelf}
      analytics={analytics}
      friends={friends}
      progression={shelfProgression}
      isShelfLoading={isShelfLoading}
      onUpdateProfile={handleUpdateProfile}
      onUpdateShowcase={handleUpdateShowcase}
      onToggleFriend={handleToggleFriend}
      onStartGame={(id) => handleMoveStatus(id, "jogando-agora")}
      onCompleteGame={handleCompleteGame}
      onMoveStatus={handleMoveStatus}
      onOpenLogSession={openQuickLogForEntry}
    />
  );
}
