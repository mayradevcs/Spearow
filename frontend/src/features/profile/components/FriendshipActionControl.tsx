import { useAuth } from "../../../app/AuthContext";
import type { FriendshipRelationStatus } from "../../../shared/api/types";
import { useProfileMutations } from "../api/profileApi";
import { FriendActions } from "./FriendActions";

export interface FriendshipActionControlProps {
  targetUserId: string;
  targetUsername: string;
  friendshipStatus: FriendshipRelationStatus;
  friendshipId: string | null;
  compact?: boolean;
}

export function FriendshipActionControl({
  targetUserId,
  targetUsername,
  friendshipStatus,
  friendshipId,
  compact = false,
}: FriendshipActionControlProps) {
  const { isAuthenticated, openAuthModal } = useAuth();
  const {
    sendFriendRequest,
    acceptFriendRequest,
    cancelOrDeclineFriendRequest,
    removeFriend,
  } = useProfileMutations();

  return (
    <FriendActions
      status={isAuthenticated ? friendshipStatus : "None"}
      name={targetUsername}
      compact={compact}
      onAdd={() =>
        isAuthenticated
          ? sendFriendRequest(targetUserId)
          : openAuthModal("login")
      }
      onAccept={
        friendshipId
          ? () => acceptFriendRequest(friendshipId)
          : undefined
      }
      onCancelOrDecline={
        friendshipId
          ? () => cancelOrDeclineFriendRequest(friendshipId)
          : undefined
      }
      onRemove={
        compact ? undefined : () => removeFriend(targetUserId)
      }
    />
  );
}
