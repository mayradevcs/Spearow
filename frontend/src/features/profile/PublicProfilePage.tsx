import { useMemo, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { motion } from "motion/react";
import { ArrowLeft, Lock } from "lucide-react";
import { useAuth } from "../../app/AuthContext";
import { ApiError } from "../../shared/api/apiClient";
import type { RecentSessionDto } from "../../shared/api/types";
import {
  usePublicProfileFriendsQuery,
  usePublicProfileQuery,
  usePublicProfileSessionsQuery,
  usePublicProfileShelfQuery,
} from "./api/profileApi";
import { FriendshipActionControl } from "./components/FriendshipActionControl";
import { ProfileArchetypesCard } from "./components/ProfileArchetypesCard";
import { ProfileFavoritesRow } from "./components/ProfileFavoritesRow";
import { ProfileHeaderCard } from "./components/ProfileHeaderCard";
import { ProfileSessionsTimeline } from "./components/ProfileSessionsTimeline";
import {
  ProfileTabsNav,
  type ProfileTabKey,
} from "./components/ProfileTabsNav";
import { PublicProfileTelemetryCard } from "./components/PublicProfileTelemetryCard";
import { PublicProfileFriendsView } from "./components/PublicProfileFriendsView";
import { PublicProfileShelfView } from "./components/PublicProfileShelfView";
import { ReportPlayer } from "./components/ReportPlayer";
import { ProfileWantToPlayBox } from "./components/ProfileWantToPlayBox";
import { RestrictedAccessPanel } from "./components/RestrictedAccessPanel";
import { resolveTodayIso } from "./lib/sessionDates";
import { ROUTES } from "../../app/routes/paths";

export interface PublicProfilePageProps {
  username: string;
  moderationSlot?: ReactNode;
}

export function PublicProfilePage({ username, moderationSlot }: PublicProfilePageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { player: sessionPlayer } = useAuth();
  const profileQuery = usePublicProfileQuery(username);
  const profile = profileQuery.data ?? null;
  const canViewFullProfile = Boolean(profile?.canViewFullProfile);
  const canViewActivity = canViewFullProfile && !profile?.isActivityHidden;
  const canViewFriends = Boolean(profile?.canViewFriends);

  const sessionsQuery = usePublicProfileSessionsQuery(
    username,
    canViewActivity
  );
  const isPrivate = Boolean(profile?.isPrivate);
  const shelfQuery = usePublicProfileShelfQuery(username, Boolean(profile) && !isPrivate);
  const friendsQuery = usePublicProfileFriendsQuery(username, canViewFriends);

  const rawTab = searchParams.get("aba");
  const activeTab: ProfileTabKey =
    rawTab === "sessoes"
      ? "sessoes"
      : rawTab === "estante"
        ? "estante"
        : rawTab === "amigos"
          ? "amigos"
          : "geral";

  const handleSelectTab = (tab: ProfileTabKey) => {
    setSearchParams(tab === "geral" ? {} : { aba: tab });
  };

  const timelineSessions: RecentSessionDto[] = useMemo(
    () =>
      (sessionsQuery.data?.sessions ?? []).map((item) => ({
        id: item.id,
        shelfEntryId: item.shelfEntryId,
        gameTitle: item.gameTitle,
        gameCoverUrl: item.gameCoverUrl ?? null,
        platform: item.platform,
        percentageReached: 0,
        minutesPlayed: item.minutesPlayed,
        note: item.note,
        sessionDate: item.sessionDate,
        dlcName: item.dlcName,
        dlcCoverUrl: item.dlcCoverUrl,
      })),
    [sessionsQuery.data?.sessions]
  );

  const shelfEntries = shelfQuery.data?.items ?? [];
  const wantToPlayEntries = useMemo(
    () => shelfEntries.filter((entry) => entry.status === "quero-jogar"),
    [shelfEntries]
  );
  const friendsList = friendsQuery.data?.friends ?? [];

  if (profileQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl py-12 text-center">
        <p className="text-sm text-zinc-400">
          Carregando perfil de @{username}...
        </p>
      </div>
    );
  }

  if (profileQuery.isError || !profile) {
    const notFound =
      profileQuery.error instanceof ApiError && profileQuery.error.status === 404;
    return (
      <section className="mx-auto max-w-xl py-12 text-center">
        <h1 className="text-lg font-bold text-zinc-100">
          {notFound
            ? "Jogador não encontrado"
            : "Não foi possível carregar o perfil"}
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          {notFound
            ? `Confira o nome @${username}.`
            : "Verifique sua conexão e tente de novo."}
        </p>
        <div className="mt-5 flex justify-center gap-4 text-sm">
          {!notFound && (
            <button
              type="button"
              onClick={() => void profileQuery.refetch()}
              className="text-[#38BDF8] hover:underline"
            >
              Tentar novamente
            </button>
          )}
          <Link to={ROUTES.HOME} className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-white">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Voltar</span>
          </Link>
        </div>
      </section>
    );
  }

  const tabQuery =
    activeTab === "sessoes"
      ? sessionsQuery
      : activeTab === "amigos"
        ? friendsQuery
        : shelfQuery;
  const canViewTab =
    activeTab === "amigos" ? canViewFriends : canViewActivity;
  const loadError = canViewTab && tabQuery.isError && (
    <p role="alert" className="text-sm text-rose-300">
      Não foi possível carregar esta seção.{" "}
      <button type="button" onClick={() => void tabQuery.refetch()} className="underline">
        Tentar novamente
      </button>
    </p>
  );

  const todayDate = resolveTodayIso(sessionsQuery.data?.todayDate);
  const friendsCount = profile.friendsCount ?? 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="profile-hud-bg relative -mx-4 -my-8 min-h-[calc(100vh-5rem)] px-4 py-8 sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12"
    >
      <div className="relative z-10 space-y-6">
        {moderationSlot}
        <ProfileHeaderCard
          player={profile}
          progression={profile.progression}
          shelf={shelfEntries}
          playingNow={profile.playingNow}
          friendsCount={friendsCount}
          isShelfLoading={shelfQuery.isLoading}
          isOwner={false}
          showRank={!isPrivate}
          headerActionSlot={
            (profile.acceptsFriendRequests !== false ||
              profile.friendshipStatus !== "None") && (
              <FriendshipActionControl
                targetUserId={profile.id}
                targetUsername={profile.username}
                friendshipStatus={profile.friendshipStatus}
                friendshipId={profile.friendshipId}
              />
            )
          }
        />

        {isPrivate ? (
          <div className="flex flex-col items-center gap-3 border-t border-white/10 py-16 text-center">
            <Lock className="h-7 w-7 text-zinc-500" />
            <p className="text-base font-semibold text-zinc-200">Este perfil é privado</p>
          </div>
        ) : (
          <>
          <ProfileTabsNav
            activeTab={activeTab}
            sessionsCount={sessionsQuery.data?.totalSessions ?? 0}
            shelfCount={canViewActivity ? shelfEntries.length : 0}
            friendsCount={friendsCount}
            showShelfTab
            showFriendsTab
            isRestricted={!canViewFullProfile}
            isFriendsRestricted={!canViewFriends}
            onSelectTab={handleSelectTab}
          />

          <div className="min-h-screen space-y-6">
            {loadError}

            {activeTab === "geral" && (
              <div className="space-y-8">
                <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-2 lg:items-start">
                  <ProfileFavoritesRow
                    favorites={profile.favorites}
                    shelf={shelfEntries}
                    isOwner={false}
                  />

                  <ProfileArchetypesCard
                    archetypes={profile.archetypes}
                    shelf={shelfEntries}
                    isOwner={false}
                  />
                </div>

                {profile.telemetrySummary && (
                  <div className="border-t border-white/[0.06] pt-6">
                    <PublicProfileTelemetryCard telemetrySummary={profile.telemetrySummary} />
                  </div>
                )}

                {!shelfQuery.isError && (
                  <div className="border-t border-white/[0.06] pt-6">
                    <ProfileWantToPlayBox
                      wantToPlayList={wantToPlayEntries}
                      showViewAllLink={false}
                      isLoading={shelfQuery.isLoading}
                    />
                  </div>
                )}
              </div>
            )}

            {activeTab === "sessoes" &&
              (!canViewActivity ? (
                <RestrictedAccessPanel
                  isHiddenByOwner={profile.isActivityHidden}
                  targetUserId={profile.id}
                  targetUsername={profile.username}
                  friendshipStatus={profile.friendshipStatus}
                  friendshipId={profile.friendshipId}
                  sectionLabel="A linha do tempo de sessões"
                />
              ) : tabQuery.isError ? null : (
                <ProfileSessionsTimeline
                  sessions={timelineSessions}
                  totalSessions={sessionsQuery.data?.totalSessions ?? timelineSessions.length}
                  shelf={shelfEntries}
                  todayDate={todayDate}
                  isLoading={sessionsQuery.isLoading}
                  isOwner={false}
                />
              ))}

            {activeTab === "estante" &&
              (!canViewActivity ? (
                <RestrictedAccessPanel
                  isHiddenByOwner={profile.isActivityHidden}
                  targetUserId={profile.id}
                  targetUsername={profile.username}
                  friendshipStatus={profile.friendshipStatus}
                  friendshipId={profile.friendshipId}
                  sectionLabel="A estante completa"
                />
              ) : tabQuery.isError ? null : (
                <PublicProfileShelfView
                  entries={shelfEntries}
                  isLoading={shelfQuery.isLoading}
                  username={profile.username}
                />
              ))}

            {activeTab === "amigos" &&
              (!canViewFriends ? (
                <RestrictedAccessPanel
                  isHiddenByOwner={profile.isFriendListHidden}
                  targetUserId={profile.id}
                  targetUsername={profile.username}
                  friendshipStatus={profile.friendshipStatus}
                  friendshipId={profile.friendshipId}
                  sectionLabel="A lista de amigos"
                />
              ) : tabQuery.isError ? null : (
                <PublicProfileFriendsView
                  friends={friendsList}
                  totalFriends={friendsQuery.data?.totalFriends ?? friendsCount}
                  isLoading={friendsQuery.isLoading}
                  username={profile.username}
                  currentUserId={sessionPlayer?.id ?? null}
                />
              ))}
          </div>
          </>
        )}

        {sessionPlayer && profile.canBeReported !== false && <ReportPlayer username={profile.username} />}
      </div>
    </motion.div>
  );
}
