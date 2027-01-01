import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../app/AuthContext";
import { QUERY_KEYS } from "../../../shared/api/queryKeys";
import type { CompletionTier, FeedAction, FeedSessionItemDto } from "../../../shared/api/types";

export type ActivityAction = FeedAction | "StartedGame" | "PausedGame";

export interface Person {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  isViewer: boolean;
}

export interface FeedReaction {
  userId: string;
  displayName: string;
  isViewer: boolean;
  key: string;
}

export interface FeedEntry {
  id: string;
  userId: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  gameId: string;
  gameTitle: string;
  coverUrl: string | null;
  action: ActivityAction;
  occurredAtUtc: string;
  platform: string;
  durationMinutes: number | null;
  checkpointNote: string | null;
  dlcName: string | null;
  dlcCoverUrl: string | null;
  completionTier: CompletionTier | null;
  also: Person[] | null;
  isViewer: boolean;
  reactions: FeedReaction[] | null;
  absorbed?: FeedEntry[];
}

export interface ReactionChange {
  activityId: string;
  action: ActivityAction;
  reaction: string | null;
}

const HOME_ACTIONS: ActivityAction[] = ["LoggedSession", "CompletedGame", "AddedToWantToPlay"];

function useFeedItems<T>(select: (items: FeedEntry[]) => T) {
  const { apiClient } = useAuth();
  return useQuery({
    queryKey: QUERY_KEYS.friendsFeed,
    queryFn: async (): Promise<FeedEntry[]> => {
      const data = await apiClient.get<{ items: FeedEntry[] }>("/api/friends/feed");
      if (!Array.isArray(data?.items)) {
        throw new Error("Resposta inválida ao carregar o feed dos amigos.");
      }
      return data.items;
    },
    select,
    retry: false,
  });
}

const toHomeItems = (items: FeedEntry[]): FeedSessionItemDto[] =>
  items
    .filter((item) => !item.isViewer && HOME_ACTIONS.includes(item.action))
    .map(({ userId, coverUrl, occurredAtUtc, action, isViewer: _, ...item }) => ({
      ...item,
      action: action as FeedAction,
      playerId: userId,
      gameCoverUrl: coverUrl ?? "",
      playedAt: occurredAtUtc,
    }));

const keepAll = (items: FeedEntry[]) => items;

export const useFriendsFeedQuery = () => useFeedItems(toHomeItems);

export const useFeedQuery = () => useFeedItems(keepAll);

function applyChange(item: FeedEntry, { activityId, action, reaction }: ReactionChange): FeedEntry {
  if (item.id !== activityId || item.action !== action) return item;
  const others = (item.reactions ?? []).filter((r) => !r.isViewer);
  const mine = reaction ? [{ userId: "viewer", displayName: "Você", isViewer: true, key: reaction }] : [];
  return { ...item, reactions: [...others, ...mine] };
}

export function useReactMutation() {
  const { apiClient } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (changes: ReactionChange[]) => {
      for (const change of changes) await apiClient.put("/api/friends/feed/reactions", change);
    },
    onMutate: async (changes) => {
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.friendsFeed });
      queryClient.setQueryData<FeedEntry[]>(QUERY_KEYS.friendsFeed, (items) =>
        items?.map((item) => changes.reduce(applyChange, item))
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friendsFeed }),
  });
}
