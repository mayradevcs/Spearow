import { Navigate, useParams } from "react-router";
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
import { PublicProfilePage } from "../../features/profile/PublicProfilePage";
import { SettingsPage } from "../../features/settings/SettingsPage";
import { ShelfPage } from "../../features/shelf";
import {
  useAnalyticsQuery,
  useShelfMutations,
  useShelfQuery,
} from "../../features/shelf/hooks/useShelfWorkspace";
import { StaffProfileBox } from "../../features/staff/components/StaffProfileBox";
import { StaffPage } from "../../features/staff/StaffPage";
import { hasRole } from "../../shared/lib/roles";
import { useMyRole } from "../../shared/api/useMyRole";
import { TwoFactorNotice } from "../../features/staff/components/TwoFactorNotice";
import { ROUTES } from "./paths";

export function HomeOrLandingRoute() {
  const { isAuthenticated, isInitializing, openAuthModal } = useAuth();
  const { activePlayer } = useProfileQuery();
  const { shelf, isShelfLoading, isShelfError, refetchShelf } = useShelfQuery();
  const { friends } = useFriendsQuery();
  const { handleCompleteGame, handleMoveStatus, handleAddToShelf } = useShelfMutations();
  const { handleSearchIgdb } = useCatalogQueries();
  const { setCommandPaletteOpen } = useWorkspaceUi();

  if (isInitializing) {
    return null;
  }

  if (isAuthenticated && activePlayer) {
    return (
      <HomePage
        shelf={shelf}
        friends={friends}
        isShelfLoading={isShelfLoading}
        isShelfError={isShelfError}
        onRetryShelf={refetchShelf}
        onCompleteGame={handleCompleteGame}
        onMoveStatus={handleMoveStatus}
        onSearchIgdb={handleSearchIgdb}
        onAddToShelf={handleAddToShelf}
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
  const { shelf } = useShelfQuery();
  const { handleCompleteGame } = useShelfMutations();
  const { setCommandPaletteOpen } = useWorkspaceUi();

  return (
    <ShelfPage
      shelf={shelf}
      onCompleteGame={handleCompleteGame}
      onOpenCommandPalette={() => setCommandPaletteOpen(true)}
    />
  );
}

export function CatalogRoute() {
  const { handleSearchIgdb, handleDiscoverGames } = useCatalogQueries();
  const { shelf } = useShelfQuery();
  const { handleAddToShelf } = useShelfMutations();

  return (
    <CatalogPage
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

function ProfileLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="py-12 text-center text-sm text-slate-300">
      <p>Não foi possível carregar seu perfil.</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 text-[#38BDF8] hover:underline"
      >
        Tentar novamente
      </button>
    </div>
  );
}

export function ProfileRoute() {
  // Sem o perfil real do servidor não há o que editar: um perfil parcial salvaria campos vazios.
  const { profileQuery } = useProfileQuery();
  const { shelf, shelfProgression, isShelfLoading, isShelfError, refetchShelf } =
    useShelfQuery();
  const { analytics, isAnalyticsError, refetchAnalytics } = useAnalyticsQuery();
  const { friends, friendsQuery } = useFriendsQuery();
  const {
    handleUpdateProfile,
    handleUpdateShowcase,
    handleToggleFriend,
    acceptFriendRequest,
    cancelOrDeclineFriendRequest,
  } = useProfileMutations();
  const { handleMoveStatus, handleCompleteGame } = useShelfMutations();
  const { openQuickLogForEntry, setCommandPaletteOpen } = useWorkspaceUi();

  if (profileQuery.isError) {
    return <ProfileLoadError onRetry={() => void profileQuery.refetch()} />;
  }
  if (!profileQuery.data) return null;
  if (isShelfError || isAnalyticsError) {
    return (
      <ProfileLoadError
        onRetry={() => {
          refetchShelf();
          refetchAnalytics();
        }}
      />
    );
  }

  return (
    <ProfilePage
      player={profileQuery.data}
      shelf={shelf}
      analytics={analytics}
      friends={friends}
      friendsError={friendsQuery.isError}
      progression={shelfProgression}
      isShelfLoading={isShelfLoading}
      onUpdateProfile={handleUpdateProfile}
      onUpdateShowcase={handleUpdateShowcase}
      onOpenCommandPalette={() => setCommandPaletteOpen(true)}
      onToggleFriend={handleToggleFriend}
      onAcceptFriendRequest={acceptFriendRequest}
      onCancelOrDeclineFriendRequest={cancelOrDeclineFriendRequest}
      onStartGame={(id) => handleMoveStatus(id, "jogando-agora")}
      onCompleteGame={handleCompleteGame}
      onMoveStatus={handleMoveStatus}
      onOpenLogSession={openQuickLogForEntry}
    />
  );
}

export function SettingsRoute() {
  const { profileQuery } = useProfileQuery();
  const { handleDeleteAccount } = useProfileMutations();

  if (profileQuery.isError) {
    return <ProfileLoadError onRetry={() => void profileQuery.refetch()} />;
  }
  if (!profileQuery.data) return null;

  return (
    <SettingsPage
      player={profileQuery.data}
      onDeleteAccount={handleDeleteAccount}
    />
  );
}

export function StaffRoute() {
  const { profileQuery } = useProfileQuery();

  if (profileQuery.isError) {
    return <ProfileLoadError onRetry={() => void profileQuery.refetch()} />;
  }
  if (!profileQuery.data) return null;
  const { role = "Player", twoFactorRequired } = profileQuery.data;
  if (!hasRole(role, "Moderator")) return <Navigate to={ROUTES.HOME} replace />;
  if (twoFactorRequired) return <TwoFactorNotice />;

  return <StaffPage role={role} />;
}

export function PublicProfileRoute() {
  const { username = "" } = useParams();
  const { isAuthenticated, player: sessionPlayer } = useAuth();
  const myRole = useMyRole();
  const normalizedUsername = username.trim().toLowerCase();

  if (
    isAuthenticated &&
    sessionPlayer &&
    sessionPlayer.username.toLowerCase() === normalizedUsername
  ) {
    return <ProfileRoute />;
  }

  return (
    <PublicProfilePage
      key={normalizedUsername}
      username={username}
      moderationSlot={
        hasRole(myRole, "Moderator") && (
          <StaffProfileBox username={normalizedUsername} />
        )
      }
    />
  );
}
