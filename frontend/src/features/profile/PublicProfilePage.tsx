import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { motion } from "motion/react";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "../../app/AuthContext";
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
import { ProfileTelemetryCard } from "./components/ProfileTelemetryCard";
import { PublicProfileFriendsView } from "./components/PublicProfileFriendsView";
import { PublicProfileShelfView } from "./components/PublicProfileShelfView";
import { ProfileWantToPlayBox } from "./components/ProfileShelfHighlights";
import { RestrictedAccessPanel } from "./components/RestrictedAccessPanel";

export interface PublicProfilePageProps {
  username: string;
}

export function PublicProfilePage({ username }: PublicProfilePageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { player: sessionPlayer } = useAuth();
  const profileQuery = usePublicProfileQuery(username);
  const profile = profileQuery.data ?? null;
  const canViewFullProfile = Boolean(profile?.canViewFullProfile);

  const sessionsQuery = usePublicProfileSessionsQuery(
    username,
    canViewFullProfile
  );
  const shelfQuery = usePublicProfileShelfQuery(username, canViewFullProfile);
  const friendsQuery = usePublicProfileFriendsQuery(
    username,
    canViewFullProfile
  );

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
        <p className="font-hud-mono text-xs uppercase tracking-widest text-zinc-400">
          Carregando perfil de @{username}...
        </p>
      </div>
    );
  }

  if (profileQuery.isError || !profile) {
    return (
      <section className="mx-auto max-w-xl rounded-sm border border-white/[0.1] bg-[#111622] p-8 text-center">
        <p className="font-hud-mono text-xs uppercase tracking-widest text-zinc-400">
          404 // PERFIL INDISPONÍVEL
        </p>
        <h1 className="mt-2 text-lg font-bold text-zinc-100">
          Jogador não encontrado ou perfil privado
        </h1>
        <p className="mt-1 text-xs text-zinc-400">
          Verifique o identificador @{username} ou retorne ao início.
        </p>
        <Link
          to="/"
          className="font-hud-mono mt-5 inline-flex items-center gap-1.5 rounded-sm border border-white/[0.12] bg-[#0B0F17] px-3.5 py-2 text-xs text-zinc-200 hover:border-[#38BDF8]/50 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Voltar</span>
        </Link>
      </section>
    );
  }

  const todayDate =
    sessionsQuery.data?.todayDate ?? new Date().toISOString().slice(0, 10);
  const friendsCount = profile.friendsCount ?? 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="profile-hud-bg relative -mx-4 -my-8 min-h-[calc(100vh-5rem)] px-4 py-8 sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12"
    >
      <div
        aria-hidden="true"
        className="profile-top-grid pointer-events-none absolute inset-x-0 top-0 h-[440px]"
      />

      <div className="relative z-10 space-y-6">
        <ProfileHeaderCard
          player={profile}
          dominantGenre={profile.favoriteGenre}
          progression={profile.progression}
          shelf={shelfEntries}
          playingNow={profile.playingNow}
          friendsCount={friendsCount}
          isShelfLoading={canViewFullProfile && shelfQuery.isLoading}
          isOwner={false}
          headerActionSlot={
            <FriendshipActionControl
              targetUserId={profile.id}
              targetUsername={profile.username}
              friendshipStatus={profile.friendshipStatus}
              friendshipId={profile.friendshipId}
            />
          }
        />

        <ProfileTabsNav
          activeTab={activeTab}
          sessionsCount={timelineSessions.length}
          shelfCount={shelfEntries.length}
          friendsCount={friendsCount}
          showShelfTab
          showFriendsTab
          isRestricted={!canViewFullProfile}
          onSelectTab={handleSelectTab}
        />

        {activeTab === "geral" && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-2 lg:items-start">
              <ProfileFavoritesRow
                favorites={profile.favorites}
                favoritePlatform={profile.favoritePlatform}
                shelf={shelfEntries}
                isOwner={false}
              />

              <ProfileArchetypesCard
                archetypes={profile.archetypes}
                shelf={shelfEntries}
                isOwner={false}
              />
            </div>

            <div className="border-t border-white/[0.06] pt-6">
              <ProfileTelemetryCard
                isOwner={false}
                showActivityHeatmap={false}
                telemetrySummary={profile.telemetrySummary ?? null}
              />
            </div>

            {canViewFullProfile && (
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
          (!canViewFullProfile ? (
            <RestrictedAccessPanel
              targetUserId={profile.id}
              targetUsername={profile.username}
              friendshipStatus={profile.friendshipStatus}
              friendshipId={profile.friendshipId}
              sectionLabel="A linha do tempo de sessões"
            />
          ) : (
            <ProfileSessionsTimeline
              sessions={timelineSessions}
              shelf={shelfEntries}
              todayDate={todayDate}
            />
          ))}

        {activeTab === "estante" &&
          (!canViewFullProfile ? (
            <RestrictedAccessPanel
              targetUserId={profile.id}
              targetUsername={profile.username}
              friendshipStatus={profile.friendshipStatus}
              friendshipId={profile.friendshipId}
              sectionLabel="A estante completa"
            />
          ) : (
            <PublicProfileShelfView
              entries={shelfEntries}
              isLoading={shelfQuery.isLoading}
              username={profile.username}
            />
          ))}

        {activeTab === "amigos" &&
          (!canViewFullProfile ? (
            <RestrictedAccessPanel
              targetUserId={profile.id}
              targetUsername={profile.username}
              friendshipStatus={profile.friendshipStatus}
              friendshipId={profile.friendshipId}
              sectionLabel="A lista de amigos"
            />
          ) : (
            <PublicProfileFriendsView
              friends={friendsList}
              totalFriends={friendsQuery.data?.totalFriends ?? friendsCount}
              isLoading={friendsQuery.isLoading}
              username={profile.username}
              currentUserId={sessionPlayer?.id ?? null}
            />
          ))}
      </div>
    </motion.div>
  );
}
