export type ShelfStatusSlug =
  | "jogando-agora"
  | "pausados"
  | "quero-jogar"
  | "finalizados"
  | "abandonados";

export type GameStatus = ShelfStatusSlug;

export type CompletionTier = "None" | "MainStory" | "Explorer" | "Platinum";

export interface CampaignRun {
  id: string;
  platform: string;
  status: GameStatus;
  completionTier: CompletionTier;
  completedYear?: number | null;
  isReplay: boolean;
  createdAtUtc?: string;
  completedAtUtc?: string | null;
  totalMinutes?: number;
}

export interface NextRankRequirements {
  requiredRuns: number;
  requiredGenres: number;
  requiredPlatforms: number;
  requiredPlatinums: number;
}

export interface PlayerProgressionSummary {
  rankTier: number;
  maxRankTier: number;
  rankTitle: string;
  nextRankTitle: string | null;
  totalXp: number;
  totalCompletedRuns: number;
  totalUniqueCompletedGames: number;
  totalReplays: number;
  distinctGenres: number;
  distinctPlatforms: number;
  totalPlatinums: number;
  nextRank?: NextRankRequirements | null;
}

export interface PlayerSummaryDto {
  id: string;
  displayName: string;
  username: string;
  avatarUrl?: string | null;
}

export interface PlayerArchetypeExampleGame {
  gameId: string;
  title: string;
  coverUrl?: string | null;
  status: string;
  genres?: string[] | null;
}

export type ArchetypeRarity = "epico" | "raro" | "incomum" | "comum";

export interface PlayerArchetypeTag {
  code: string;
  label: string;
  rarity: ArchetypeRarity;
  rarityLabel: string;
  score: number;
  reason: string;
  exampleGames?: PlayerArchetypeExampleGame[] | null;
}

export interface PlayerArchetypeSummary {
  primary: PlayerArchetypeTag | null;
  secondary: PlayerArchetypeTag[];
  isCalibrating: boolean;
  completedRunsCount: number;
  minimumCompletedRunsRequired: number;
}

export interface FavoriteGameSummaryDto {
  id: string;
  title: string;
  coverUrl?: string | null;
}

export interface FavoriteFranchiseSummaryDto {
  slug: string;
  name: string;
  coverUrl?: string | null;
}

export interface ProfileFavoritesDto {
  favoriteGame?: FavoriteGameSummaryDto | null;
  favoriteFranchise?: FavoriteFranchiseSummaryDto | null;
  guiltyPleasure?: FavoriteGameSummaryDto | null;
}

export interface TimelineYearGameDto {
  id: string;
  title: string;
  coverUrl?: string | null;
}

export interface TimelineYearSummaryDto {
  year: number;
  completedCount: number;
  dominantPlatform?: string | null;
  dominantGenre?: string | null;
  games: TimelineYearGameDto[];
}

export interface CatalogFranchiseDto {
  slug: string;
  name: string;
  count: number;
  coverUrl?: string | null;
}

export type FriendListVisibility = "Everyone" | "Friends" | "Nobody";

export interface PlayerProfileDto extends PlayerSummaryDto {
  email: string;
  emailConfirmed: boolean;
  bio: string | null;
  favoritePlatform: string | null;
  isProfilePublic: boolean;
  isListedInDiscover?: boolean;
  showActivityToFriends?: boolean;
  allowFriendRequests?: boolean;
  friendListVisibility?: FriendListVisibility;
  usernameChangeAvailableAtUtc?: string | null;
  favoriteGenre: string | null;
  bannerStyle?: string;
  createdAtUtc?: string | null;
  updatedAtUtc?: string | null;
  lastLoginAtUtc?: string | null;
  onboardingCompletedAtUtc?: string | null;
  totalGamesCount?: number;
  lastSessionAtUtc?: string | null;
  archetypes?: PlayerArchetypeSummary | null;
  favorites?: ProfileFavoritesDto | null;
  ownedPlatforms?: string[] | null;
  timelineByYear?: TimelineYearSummaryDto[] | null;
  friendsCount?: number;
}

export interface TelemetryRankingItemDto {
  name: string;
  sharePct: number;
  count: number;
}

export interface TelemetryFavoriteGenreDto {
  name: string;
  sharePct: number;
  count: number;
}

export interface TelemetryMostReplayedDto {
  name: string;
  campaignsCount: number;
}

export interface PublicTelemetrySummaryDto {
  totalSessions: number;
  playingCount: number;
  playedThisWeekCount: number;
  wantToPlayCount: number;
  completedCount: number;
  replayedCount: number;
  abandonedOrPausedCount: number;
  favoriteGenre?: TelemetryFavoriteGenreDto | null;
  mostReplayedFranchise?: TelemetryMostReplayedDto | null;
  platformsCount: number;
  genres: TelemetryRankingItemDto[];
  platforms: TelemetryRankingItemDto[];
}

export interface PublicProfileFriendDto {
  id: string;
  displayName: string;
  username: string;
  avatarUrl?: string | null;
  favoritePlatform?: string | null;
  playingNowTitle?: string | null;
  friendshipStatus: FriendshipRelationStatus;
  friendshipId: string | null;
}

export interface PublicProfileFriendsResponseDto {
  totalFriends: number;
  friends: PublicProfileFriendDto[];
}

export type FriendshipRelationStatus =
  | "None"
  | "OutgoingPending"
  | "IncomingPending"
  | "Accepted";

export interface PublicPlayingNowDto {
  gameId: string;
  title: string;
  coverUrl?: string | null;
  platform: string;
  sessionCount: number;
  lastActivityAtUtc?: string | null;
}

export interface ProfileSessionTimelineItemDto {
  id: string;
  shelfEntryId: string;
  gameId: string;
  gameTitle: string;
  gameCoverUrl?: string | null;
  platform: string;
  minutesPlayed: number | null;
  note: string | null;
  sessionDate: string;
  playedAtUtc: string;
}

export interface ProfileSessionsResponseDto {
  todayDate: string;
  totalSessions: number;
  totalMinutes: number;
  sessions: ProfileSessionTimelineItemDto[];
}

export interface PublicProfileDto extends PlayerSummaryDto {
  bio: string | null;
  favoritePlatform: string | null;
  favoriteGenre: string | null;
  bannerStyle?: string;
  createdAtUtc: string;
  totalGamesCount: number;
  lastSessionAtUtc?: string | null;
  archetypes?: PlayerArchetypeSummary | null;
  favorites?: ProfileFavoritesDto | null;
  ownedPlatforms?: string[] | null;
  timelineByYear?: TimelineYearSummaryDto[] | null;
  progression?: PlayerProgressionSummary | null;
  playingNow?: PublicPlayingNowDto | null;
  friendshipStatus: FriendshipRelationStatus;
  friendshipId: string | null;
  canViewFullProfile: boolean;
  canViewFriends: boolean;
  isFriendListHidden?: boolean;
  isActivityHidden?: boolean;
  acceptsFriendRequests?: boolean;
  friendsCount?: number;
  telemetrySummary?: PublicTelemetrySummaryDto | null;
}

export interface OnboardingGameSeedDto {
  igdbId: number;
  title: string;
  slug?: string | null;
  coverUrl?: string | null;
  releaseYear?: number | null;
  firstReleaseDate?: string | null;
  genres?: string[] | null;
  officialPlatforms?: string[] | null;
  platforms?: string[] | null;
  franchiseSlug?: string | null;
  franchiseName?: string | null;
  gameId?: string | null;
  platform?: string | null;
}

export interface CompleteOnboardingRequestDto {
  displayName?: string | null;
  bio?: string | null;
  favoritePlatform?: string | null;
  ownedPlatforms?: string[] | null;
  favoriteGameId?: string | null;
  favoriteFranchiseSlug?: string | null;
  favoriteFranchiseName?: string | null;
  guiltyPleasureGameId?: string | null;
  favoriteGame?: OnboardingGameSeedDto | null;
  guiltyPleasureGame?: OnboardingGameSeedDto | null;
  playingNowGame?: OnboardingGameSeedDto | null;
  wantToPlayGames?: OnboardingGameSeedDto[] | null;
  wantToPlayGameIds?: string[] | null;
}

export interface CatalogGameDto {
  id: string;
  igdbId: number;
  title: string;
  slug?: string;
  coverUrl: string;
  releaseYear: number;
  firstReleaseDate?: string | null;
  isUnreleased?: boolean;
  genres: string[];
  platforms: string[];
  officialPlatforms: string[];
  availableShelfPlatforms: string[];
  themes: string[];
  gameModes: string[];
  timeToBeatHastilyMinutes?: number | null;
  timeToBeatNormallyMinutes?: number | null;
  timeToBeatCompletelyMinutes?: number | null;
  mainStoryMinutes?: number | null;
  explorerMinutes?: number | null;
  completionistMinutes?: number | null;
  durationSource?: string | null;
  summary?: string | null;
  developer?: string | null;
  franchiseSlug?: string | null;
  franchiseName?: string | null;
  collectionName?: string | null;
  criticRating?: number | null;
  registeredPlatforms: string[];
  existingUserGameId?: string | null;
  runs?: CampaignRun[];
}

export interface GenreDiscoverySectionDto {
  slug: string;
  name: string;
  tagline: string;
  games: CatalogGameDto[];
}

export interface ProgressLogDto {
  id: string;
  percentageReached: number;
  minutesPlayed: number | null;
  note: string | null;
  sessionDate: string;
}

export interface CompletionRecordDto {
  completedMainStory: boolean;
  completed100Percent: boolean;
  completionYear: number | null;
}

export interface ShelfEntryDto {
  id: string;
  gameId: string;
  igdbId?: number;
  title: string;
  coverUrl: string;
  releaseYear: number;
  firstReleaseDate?: string | null;
  isUnreleased?: boolean;
  genres: string[];
  platforms: string[];
  officialPlatforms?: string[];
  themes: string[];
  gameModes: string[];
  platform: string;
  playedPlatform?: string | null;
  status: ShelfStatusSlug;
  percentageReached: number;
  totalMinutes: number;
  sessionCount: number;
  lastSessionDate: string | null;
  updatedAt?: string | null;
  lastNote: string | null;
  lastCheckpointNote?: string | null;
  timeToBeatHastilyMinutes?: number | null;
  timeToBeatNormallyMinutes?: number | null;
  timeToBeatCompletelyMinutes?: number | null;
  mainStoryMinutes?: number | null;
  explorerMinutes?: number | null;
  completionistMinutes?: number | null;
  durationSource?: string | null;
  summary?: string | null;
  developer?: string | null;
  franchiseSlug?: string | null;
  franchiseName?: string | null;
  completionYear?: number | null;
  completion: CompletionRecordDto | null;
  logs: ProgressLogDto[];
  userGameId?: string;
  completionTier?: CompletionTier;
  runs: CampaignRun[];
  replayCount: number;
  registeredPlatforms?: string[];
  /** Presentes apenas nos itens "jogando agora" / "pausados" da estante de amigos. */
  runNumber?: number;
  isReplay?: boolean;
}

export interface ShelfResponseDto {
  items: ShelfEntryDto[];
  progression?: PlayerProgressionSummary | null;
}

export interface LogSessionRequestDto {
  shelfEntryId: string;
  durationMinutes: number;
  checkpointNote: string | null;
  sessionDate?: string;
  igdbId?: number;
  title?: string;
  slug?: string;
  coverUrl?: string | null;
  releaseYear?: number | null;
  developer?: string | null;
  platforms?: string[];
  genres?: string[];
  themes?: string[];
  gameModes?: string[];
  timeToBeatHastilyMinutes?: number | null;
  timeToBeatNormallyMinutes?: number | null;
  timeToBeatCompletelyMinutes?: number | null;
  summary?: string | null;
}

export interface LogSessionResponseDto {
  sessionId: string;
  shelfEntryId: string;
  status: ShelfStatusSlug;
  durationMinutes: number;
  totalMinutes: number;
  sessionCount: number;
  lastCheckpointNote: string | null;
  sessionDate: string;
}

export interface GameSessionItemDto {
  id: string;
  gameId: string;
  durationMinutes: number;
  playedAt: string;
  checkpointNote: string | null;
}

export interface GameSessionsResponseDto {
  gameId: string;
  title: string;
  coverUrl: string | null;
  platform: string;
  status: ShelfStatusSlug | number | string;
  lastCheckpointNote: string | null;
  totalMinutes: number;
  sessionCount: number;
  sessions: GameSessionItemDto[];
}

export interface UpdateSessionRequestDto {
  durationMinutes: number;
  checkpointNote: string | null;
  playedAt?: string;
}

export interface UpdateSessionResponseDto {
  sessionId: string;
  gameId: string;
  durationMinutes: number;
  playedAt: string;
  checkpointNote: string | null;
  totalMinutes: number;
  sessionCount: number;
  lastCheckpointNote: string | null;
}

export interface DeleteSessionResponseDto {
  deletedSessionId: string;
  gameId: string;
  totalMinutes: number;
  sessionCount: number;
  lastCheckpointNote: string | null;
}

export interface DistributionItemDto {
  name: string;
  gameCount: number;
  totalMinutes: number;
  sharePct: number;
}

export interface DailyRhythmBarDto {
  date: string;
  label: string;
  totalMinutes: number;
  heightPct: number;
}

export interface DaySummaryDto {
  date: string;
  totalMinutes: number;
  gameTitles: string[];
}

export interface RecentSessionDto {
  id: string;
  shelfEntryId: string;
  gameTitle: string;
  gameCoverUrl?: string | null;
  platform: string;
  percentageReached: number;
  minutesPlayed: number | null;
  note: string | null;
  sessionDate: string;
}

export interface RecommendationDto {
  gameId: string | null;
  title: string;
  coverUrl: string | null;
  releaseYear: number;
  genre: string;
  justification: string;
  isFromCatalog: boolean;
  topGenres: string[];
}

export interface AnalyticsDto {
  todayDate: string;
  countsByStatus: Record<ShelfStatusSlug, number>;
  totalGames: number;
  totalMinutes: number;
  totalSessions: number;
  averageMinutesPerSession: number;
  activeAverageProgressPct: number;
  completionRatePct: number;
  dominantGenre: string | null;
  todaySummary: DaySummaryDto;
  yesterdaySummary: DaySummaryDto;
  genreDistribution: DistributionItemDto[];
  platformDistribution: DistributionItemDto[];
  sessionRhythm: DailyRhythmBarDto[];
  recentSessions: RecentSessionDto[];
  recommendation: RecommendationDto | null;
}

export interface AuthTokenResponseDto {
  accessToken: string;
  playerId: string;
  displayName: string;
  username: string;
  avatarUrl?: string | null;
}

export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface RegisterRequestDto {
  displayName: string;
  username: string;
  email: string;
  password: string;
}

export interface ConfirmEmailRequestDto {
  token: string;
}

export interface FeedSessionItemDto {
  id: string;
  playerId: string;
  displayName: string;
  username: string;
  gameId: string;
  gameTitle: string;
  gameCoverUrl: string;
  platform: string;
  durationMinutes: number;
  checkpointNote: string | null;
  playedAt: string;
}

export interface FriendActivityDto {
  id: string;
  displayName: string;
  username: string;
  isFriend: boolean;
  currentGameTitle: string;
  currentGameGenre: string | null;
  currentGameProgressPct: number | null;
  todayMinutes: number;
  lastActivityText: string;
  friendshipStatus?: FriendshipRelationStatus;
  friendshipId?: string | null;
}

export interface FriendRequestDto {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: string;
  createdAtUtc: string;
  respondedAtUtc?: string | null;
}

export interface FriendRequestItemDto {
  id: string;
  userId: string;
  displayName: string;
  username: string;
  avatarUrl?: string | null;
  status: string;
  createdAtUtc: string;
}

export interface FriendRequestsResponseDto {
  incoming: FriendRequestItemDto[];
  outgoing: FriendRequestItemDto[];
}

export type NotificationType =
  | "FriendRequestReceived"
  | "FriendRequestAccepted";

export interface NotificationItemDto {
  id: string;
  type: NotificationType | string;
  referenceId: string;
  actorUserId: string;
  actorDisplayName: string;
  actorUsername: string;
  actorAvatarUrl?: string | null;
  isRead: boolean;
  createdAtUtc: string;
  canRespond: boolean;
}

export interface NotificationsResponseDto {
  unreadCount: number;
  items: NotificationItemDto[];
}
