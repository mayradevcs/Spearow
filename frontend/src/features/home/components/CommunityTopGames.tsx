import type { CommunityTopGameDto } from "../../../shared/api/highlightsApi";

/** "Ana e Bia jogando agora", "Ana, Bia e mais 3 jogando agora" ou só a contagem, se ninguém puder ser nomeado. */
function PlayingNow({ count, names }: { count: number; names: string[] }) {
  if (count === 0) return null;
  const others = count - names.length;
  const listed = names.join(others > 0 ? ", " : " e ");
  return (
    <span className="block text-xs text-[#34D399]">
      {names.length === 0 ? (
        `${count} jogando agora`
      ) : (
        <>
          <span className="font-bold">{listed}</span>
          {others > 0 && ` e mais ${others}`} jogando agora
        </>
      )}
    </span>
  );
}

export function CommunityTopGames({
  games,
  onViewGame,
}: {
  games: CommunityTopGameDto[];
  onViewGame: (game: CommunityTopGameDto) => void;
}) {
  return (
    <ol className="grid divide-y divide-white/[0.08] md:grid-cols-3 md:gap-4 md:divide-y-0">
      {games.map((game, i) => (
        <li key={game.gameId} className="min-w-0 py-3 first:pt-0 md:py-0">
          <button type="button" onClick={() => onViewGame(game)} className="group flex min-w-0 items-center gap-4 text-left md:gap-3">
            <span className="w-8 shrink-0 text-lg font-bold text-[#D8B4FE] md:w-6">{i + 1}º</span>
            <span className="block w-16 shrink-0 overflow-hidden rounded-md bg-[#161C2B]">
              {game.coverUrl ? (
                <img loading="lazy" decoding="async" src={game.coverUrl} alt="" className="aspect-[3/4] w-full object-cover transition-[filter] duration-300 group-hover:brightness-110" />
              ) : (
                <span className="block aspect-[3/4] w-full" />
              )}
            </span>
            <span className="block min-w-0 space-y-1">
              <span className="block text-sm font-bold text-white group-hover:text-[#D8B4FE]">{game.title}</span>
              <span className="font-hud-mono block text-xs text-zinc-400">{game.playerCount} pessoas</span>
              <PlayingNow count={game.playingNowCount} names={game.playingNowNames} />
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
