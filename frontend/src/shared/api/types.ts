export type ShelfStatusSlug =
  | "jogando-agora"
  | "quero-jogar"
  | "finalizados"
  | "abandonados";

export type AvatarColor = "violet" | "fuchsia" | "indigo" | "emerald";

export interface PlayerSummaryDto {
  id: string;
  displayName: string;
  username: string;
  avatarColor: AvatarColor;
  avatarUrl?: string | null;
}

export interface PlayerProfileDto extends PlayerSummaryDto {
  email: string;
  emailConfirmed: boolean;
  bio: string | null;
  favoritePlatform: string | null;
  isPublicProfile: boolean;
  favoriteGenre: string | null;
}

export interface CatalogGameDto {
  id: string;
  igdbId: number;
  title: string;
  slug?: string;
  coverUrl: string;
  releaseYear: number;
  genres: string[];
  officialPlatforms: string[];
  availableShelfPlatforms: string[];
  timeToBeatHastilyMinutes?: number | null;
  timeToBeatNormallyMinutes?: number | null;
  timeToBeatCompletelyMinutes?: number | null;
  summary?: string | null;
  developer?: string | null;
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
  genres: string[];
  officialPlatforms?: string[];
  platform: string;
  status: ShelfStatusSlug;
  percentageReached: number;
  totalMinutes: number;
  sessionCount: number;
  lastSessionDate: string | null;
  lastNote: string | null;
  lastCheckpointNote?: string | null;
  timeToBeatHastilyMinutes?: number | null;
  timeToBeatNormallyMinutes?: number | null;
  timeToBeatCompletelyMinutes?: number | null;
  summary?: string | null;
  developer?: string | null;
  completion: CompletionRecordDto | null;
  logs: ProgressLogDto[];
}

export interface LogSessionRequestDto {
  shelfEntryId: string;
  durationMinutes: number;
  checkpointNote: string | null;
  sessionDate?: string;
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
  avatarColor: AvatarColor;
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
  avatarColor: AvatarColor;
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
  avatarColor: AvatarColor;
  isFriend: boolean;
  currentGameTitle: string;
  currentGameGenre: string | null;
  currentGameProgressPct: number | null;
  todayMinutes: number;
  lastActivityText: string;
}
