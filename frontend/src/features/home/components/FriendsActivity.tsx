import { Link } from "react-router";
import { buildProfilePath } from "../../../app/routes/paths";
import type { FeedSessionItemDto } from "../../../shared/api/types";
import { formatDurationCompact, formatRelativeTimePtBr } from "../../../shared/lib/formatters";
import { useFriendsFeedQuery } from "../../feed";
import { PlatformIcon } from "../../../shared/ui/PlatformIcon";
import { SaveSlotBox, TimeColumns } from "../../shelf";

const VERBS = { LoggedSession: "jogou", CompletedGame: "zerou", AddedToWantToPlay: "quer jogar" };

export function FriendsActivity({
  onViewGame,
}: {
  onViewGame: (item: FeedSessionItemDto) => void;
}) {
  const { data: feed = [], isPending, isError } = useFriendsFeedQuery();
  const items = feed.slice(0, 5);

  if (isPending) return null;
  if (isError) {
    return (
      <p role="alert" className="text-sm text-rose-300">
        Não foi possível carregar as novidades dos amigos.
      </p>
    );
  }
  if (items.length === 0) return <p className="text-sm text-zinc-400">Seus amigos não têm novidades nos últimos 14 dias.</p>;

  return (
    <ul className="divide-y divide-white/[0.08]">
      {items.map((item) => (
        <li key={item.id} className="space-y-2 py-4 first:pt-0">
          <div className="flex gap-3">
            <button
              type="button"
              aria-label={`Ver ${item.dlcName ?? item.gameTitle}`}
              onClick={() => onViewGame(item)}
              className="group w-[4.5rem] shrink-0 self-start overflow-hidden rounded-md"
            >
              {item.gameCoverUrl ? (
                <img src={item.dlcCoverUrl ?? item.gameCoverUrl} alt="" loading="lazy" className="aspect-[3/4] w-full object-cover transition-[filter] duration-300 group-hover:brightness-110" />
              ) : (
                <span className="block aspect-[3/4] w-full bg-[#161C2B]" />
              )}
            </button>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <Link to={buildProfilePath(item.username)} className="min-w-0 truncate text-sm font-bold text-[#7DD3FC] hover:underline">
                  {item.displayName}
                </Link>
                <time dateTime={item.playedAt} className="font-hud-mono shrink-0 text-xs text-[#D8B4FE]">
                  {formatRelativeTimePtBr(item.playedAt)}
                </time>
              </div>
              <p className="font-hud-mono flex items-start gap-1.5 text-xs text-zinc-400">
                <PlatformIcon platform={item.platform} className="h-4 w-4 shrink-0 text-zinc-200" />
                <span>
                  {VERBS[item.action ?? "LoggedSession"]} <span className="text-white">{item.dlcName ?? item.gameTitle}</span>
                  {item.dlcName && `, DLC de ${item.gameTitle},`}
                  {item.platform && ` no ${item.platform}`}
                </span>
              </p>
              {item.durationMinutes !== null && (
                <TimeColumns played={{ name: "Jogatina", value: formatDurationCompact(item.durationMinutes) }} estimates={[]} />
              )}
            </div>
          </div>
          {item.checkpointNote && <SaveSlotBox label="Save slot" note={item.checkpointNote} />}
        </li>
      ))}
    </ul>
  );
}
