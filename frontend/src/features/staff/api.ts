import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../app/AuthContext";
import { QUERY_KEYS } from "../../shared/api/queryKeys";
import type { CatalogGameDto } from "../../shared/api/types";
import type { UserRole } from "../../shared/lib/roles";

export type SanctionKind = "Warning" | "Silence" | "Block" | "Ban";

export interface SanctionDto {
  id: string;
  kind: SanctionKind;
  reason: string;
  actorUsername: string;
  createdAtUtc: string;
  endsAtUtc: string | null;
  liftedAtUtc: string | null;
  liftedByUsername: string | null;
}

export interface StaffNoteDto {
  id: string;
  username: string;
  text: string;
  authorUsername: string;
  createdAtUtc: string;
}

export interface StaffPersonDto {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: UserRole;
  gamesCount: number;
  sanction: SanctionDto | null;
  hasNotes: boolean;
  accountDeleted: boolean;
}

export type PeopleFilter = "all" | "active" | "punished" | "silenced" | "blocked" | "banned" | "noted";

interface StaffPeopleDto {
  items: StaffPersonDto[];
  counts: Record<PeopleFilter, number>;
}

interface StaffPersonDetailDto {
  person: StaffPersonDto;
  bio: string | null;
  completedCount: number;
  friendsCount: number;
  createdAtUtc: string;
  history: SanctionDto[];
  notes: StaffNoteDto[];
  canApply: SanctionKind[];
  canLift: boolean;
  canModerate: boolean;
  canChangeRole: boolean;
}

export type StaffPersonDetail = StaffPersonDetailDto;

interface StaffOverviewDto {
  accounts: number;
  activeThisWeek: number;
  activeSanctions: number;
  staffCount: number;
  notes: StaffNoteDto[];
  actions: string[];
}

export type CheckedField = "Username" | "Nome" | "Bio";

const personPath = (username: string) => `/api/staff/people/${encodeURIComponent(username)}`;

export function useStaffPeople(filter: PeopleFilter, search: string, enabled = true) {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: [...QUERY_KEYS.staff, "people", filter, search],
    queryFn: ({ signal }) =>
      apiClient.get<StaffPeopleDto>(
        `/api/staff/people?${new URLSearchParams({ filter, search })}`,
        { signal }
      ),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useStaffPerson(username: string, enabled = true) {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: [...QUERY_KEYS.staff, "person", username.toLowerCase()],
    queryFn: ({ signal }) => apiClient.get<StaffPersonDetail>(personPath(username), { signal }),
    retry: false,
    enabled,
  });
}

export function useStaffTeam() {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: [...QUERY_KEYS.staff, "team"],
    queryFn: () => apiClient.get<StaffPersonDto[]>("/api/staff/team"),
  });
}

export function useStaffOverview() {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: [...QUERY_KEYS.staff, "overview"],
    queryFn: () => apiClient.get<StaffOverviewDto>("/api/staff/overview"),
  });
}

function useStaffMutation<T>(send: (input: T) => Promise<unknown>, alsoStale: readonly (readonly string[])[] = []) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: () =>
      Promise.all(
        [QUERY_KEYS.staff, QUERY_KEYS.publicProfiles, ...alsoStale].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey })
        )
      ),
  });
}

export function useModeration(username: string) {
  const { apiClient } = useAuth();
  const path = personPath(username);

  return {
    sanction: useStaffMutation(
      (input: { kind: SanctionKind; reason: string; days?: number; password?: string; confirmUsername?: string }) =>
        apiClient.post(`${path}/${input.kind === "Ban" ? "ban" : "sanctions"}`, input)
    ),
    lift: useStaffMutation(() => apiClient.delete(`${path}/sanction`)),
    addNote: useStaffMutation((text: string) => apiClient.post(`${path}/notes`, { text })),
    clearContent: useStaffMutation((field: "bio" | "avatar" | "displayName") =>
      apiClient.post(`${path}/clear`, { [field]: true })
    ),
    changeRole: useStaffMutation((input: { role: UserRole; password: string }) =>
      apiClient.put(`${path}/role`, input)
    ),
  };
}

export function useLiftBan() {
  const { apiClient } = useAuth();
  return useStaffMutation((id: string) => apiClient.delete(`/api/staff/bans/${id}`));
}

export function useBlockedWords() {
  const { apiClient } = useAuth();
  const words = useQuery({
    queryKey: [...QUERY_KEYS.staff, "words"],
    queryFn: () => apiClient.get<string[]>("/api/staff/words"),
  });

  return {
    words,
    add: useStaffMutation((term: string) => apiClient.post("/api/staff/words", { term })),
    remove: useStaffMutation((term: string) =>
      apiClient.delete(`/api/staff/words/${encodeURIComponent(term)}`)
    ),
  };
}

export function useTextCheck(field: CheckedField, text: string) {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: [...QUERY_KEYS.staff, "check", field, text],
    queryFn: ({ signal }) =>
      apiClient.get<{ problem: string | null }>(
        `/api/staff/words/check?${new URLSearchParams({ field, text })}`,
        { signal }
      ),
    enabled: !!text,
  });
}

export type SuggestionField = "MainStory" | "Explorer" | "Completionist" | "PlatformAdd" | "PlatformRemove" | "Cover" | "Banner";

export interface SuggestionDto {
  id: string;
  gameId: string;
  gameTitle: string;
  gameCoverUrl: string;
  field: SuggestionField;
  oldValue: string | null;
  newValue: string;
  currentValue: string | null;
  authorUsername: string;
  isMine: boolean;
  note: string | null;
  createdAtUtc: string;
  status: "Pending" | "Approved" | "Rejected";
  decidedByUsername: string | null;
  decidedAtUtc: string | null;
}

export function useSuggestions(decided: boolean, enabled = true) {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: [...QUERY_KEYS.staff, "suggestions", decided],
    queryFn: () => apiClient.get<SuggestionDto[]>(`/api/staff/suggestions?decided=${decided}`),
    enabled,
  });
}

export function useDecideSuggestions() {
  const { apiClient } = useAuth();
  return useStaffMutation(
    (input: { approve: { id: string; currentValue: string | null }[]; reject: string[] }) =>
      apiClient.post("/api/staff/suggestions/decide", input),
    [QUERY_KEYS.catalog, QUERY_KEYS.discoverGames, QUERY_KEYS.shelf]
  );
}

export interface QueuedDlc {
  igdbId: number;
  parentIgdbId: number;
  parentTitle: string | null;
  name: string;
  coverUrl: string | null;
}

export function useDlcQueue(enabled = true) {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: [...QUERY_KEYS.staff, "dlc-queue"],
    queryFn: () => apiClient.get<QueuedDlc[]>("/api/staff/catalog/queue"),
    enabled,
  });
}

export function useDecideDlcQueue() {
  const { apiClient } = useAuth();
  return useStaffMutation(
    (input: { igdbIds: number[]; listed: boolean }) => apiClient.post("/api/staff/catalog/queue", input),
    [QUERY_KEYS.catalog, QUERY_KEYS.shelf]
  );
}

export function useTrendingGames() {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: [...QUERY_KEYS.staff, "trending"],
    queryFn: () => apiClient.get<CatalogGameDto[]>("/api/staff/highlight/trending"),
    staleTime: 60 * 60_000,
  });
}

export function usePublishHighlight() {
  const { apiClient } = useAuth();
  return useStaffMutation(
    (highlight: { igdbId: number; artDataUrl?: string }) => apiClient.put("/api/staff/highlight", highlight),
    [QUERY_KEYS.communityHighlights]
  );
}

export interface RetiredItem {
  path: string;
  body: object;
  name: string;
  kind: string;
  coverUrl: string | null;
}

interface RetiredDto {
  games: { igdbId: number; title: string; coverUrl: string | null; sameGame: boolean }[];
  dlcs: { igdbId: number; parentIgdbId: number; parentTitle: string | null; name: string; coverUrl: string | null }[];
}

export function useRetired() {
  const { apiClient } = useAuth();
  const list = useQuery({
    queryKey: [...QUERY_KEYS.staff, "retired"],
    queryFn: async () => {
      const { games, dlcs } = await apiClient.get<RetiredDto>("/api/staff/catalog");
      return [
        ...games.map((game): RetiredItem => ({
          path: `/api/staff/catalog/${game.igdbId}`,
          body: { hidden: false, sameGame: game.sameGame },
          name: game.title,
          kind: "Jogo",
          coverUrl: game.coverUrl,
        })),
        ...dlcs.map((dlc): RetiredItem => ({
          path: `/api/staff/catalog/${dlc.parentIgdbId}/dlcs/${dlc.igdbId}`,
          body: { listed: true },
          name: dlc.name,
          kind: dlc.parentTitle ? `DLC de ${dlc.parentTitle}` : "DLC",
          coverUrl: dlc.coverUrl,
        })),
      ];
    },
  });

  return {
    list,
    restore: useStaffMutation(
      (item: RetiredItem) => apiClient.put(item.path, item.body),
      [QUERY_KEYS.catalog, QUERY_KEYS.discoverGames, QUERY_KEYS.upcomingGames, QUERY_KEYS.gameDlcsAll, QUERY_KEYS.dlcCounts]
    ),
  };
}
