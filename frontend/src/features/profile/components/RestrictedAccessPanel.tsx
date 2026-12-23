import { Lock } from "lucide-react";
import type { FriendshipRelationStatus } from "../../../shared/api/types";
import { FriendshipActionControl } from "./FriendshipActionControl";

export interface RestrictedAccessPanelProps {
  targetUserId: string;
  targetUsername: string;
  friendshipStatus: FriendshipRelationStatus;
  friendshipId: string | null;
  sectionLabel: string;
}

export function RestrictedAccessPanel({
  targetUserId,
  targetUsername,
  friendshipStatus,
  friendshipId,
  sectionLabel,
}: RestrictedAccessPanelProps) {
  return (
    <section
      data-testid="restricted-access-panel"
      className="rounded-sm border border-white/[0.1] bg-[#111622] px-6 py-10 text-center"
    >
      <div className="mx-auto flex max-w-md flex-col items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-sm border border-white/[0.12] bg-[#161C2B] text-zinc-300">
          <Lock className="h-4 w-4" />
        </div>

        <p className="font-hud-mono text-xs font-semibold uppercase tracking-widest text-[#38BDF8]">
          ACESSO RESTRITO
        </p>

        <p className="text-sm leading-relaxed text-zinc-300">
          {sectionLabel} de{" "}
          <span className="font-hud-mono text-zinc-100">@{targetUsername}</span>{" "}
          é visível apenas para amigos.
        </p>

        <div className="pt-2">
          <FriendshipActionControl
            targetUserId={targetUserId}
            targetUsername={targetUsername}
            friendshipStatus={friendshipStatus}
            friendshipId={friendshipId}
          />
        </div>
      </div>
    </section>
  );
}
