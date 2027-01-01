import type { PlayerProfileDto } from "../../../shared/api/types";
import { useAccountMutations } from "../api/accountApi";
import { FeedbackMessage, useSubmit } from "./fields";

export function NotificationToggles({ player }: { player: PlayerProfileDto }) {
  const { updateNotifications } = useAccountMutations();
  const { isSubmitting, feedback, submit } = useSubmit();

  return (
    <div className="space-y-5">
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          role="switch"
          aria-label="Reações no feed"
          checked={player.notifyReactions ?? true}
          disabled={isSubmitting}
          onChange={(event) => {
            const notify = event.target.checked;
            void submit(() => updateNotifications(notify));
          }}
          className="mt-0.5 h-4 w-4 accent-[#10B981]"
        />
        <span>
          <span className="block text-sm font-medium text-zinc-100">Reações no feed</span>
          <span className="block text-xs text-zinc-400">
            Avisa no sininho quando um amigo reage a uma atividade sua.
          </span>
        </span>
      </label>
      <FeedbackMessage feedback={feedback} />
    </div>
  );
}
