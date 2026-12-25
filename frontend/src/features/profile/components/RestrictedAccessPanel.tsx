import { Lock } from "lucide-react";
import type { FriendshipRelationStatus } from "../../../shared/api/types";
import { FriendshipActionControl } from "./FriendshipActionControl";

export interface RestrictedAccessPanelProps {
  targetUserId: string;
  targetUsername: string;
  friendshipStatus: FriendshipRelationStatus;
  friendshipId: string | null;
  sectionLabel: string;
  isHiddenByOwner?: boolean;
}

export function RestrictedAccessPanel({
  targetUserId,
  targetUsername,
  friendshipStatus,
  friendshipId,
  sectionLabel,
  isHiddenByOwner = false,
}: RestrictedAccessPanelProps) {
  return (
    <section
      data-testid="restricted-access-panel"
      className="py-10 text-center"
    >
      <div className="mx-auto flex max-w-md flex-col items-center gap-3">
        <div className="text-zinc-400">
          <Lock className="h-4 w-4" />
        </div>

        <p className="text-sm font-semibold text-white">
          Acesso restrito
        </p>

        <p className="text-sm leading-relaxed text-zinc-300">
          {sectionLabel} de{" "}
          <span className="text-zinc-100">@{targetUsername}</span>{" "}
          {isHiddenByOwner
            ? "não é compartilhada por este jogador."
            : "é visível apenas para amigos."}
        </p>

        {!isHiddenByOwner && (
          <div className="pt-2">
            <FriendshipActionControl
              targetUserId={targetUserId}
              targetUsername={targetUsername}
              friendshipStatus={friendshipStatus}
              friendshipId={friendshipId}
            />
          </div>
        )}
      </div>
    </section>
  );
}
