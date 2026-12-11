import type { FeedSessionItemDto } from "../../../shared/api/types";
import { sortFeedNewestFirst, usePublicFeedQuery } from "../api/feedApi";
import { FeedSessionCard } from "./FeedSessionCard";
import { FeedSkeleton } from "./FeedSkeleton";

interface FeedPageProps {
  sessions?: FeedSessionItemDto[];
  isLoading?: boolean;
  now?: Date;
}

export function FeedPage({
  sessions: sessionsProp,
  isLoading: isLoadingProp,
  now,
}: FeedPageProps) {
  const isControlled = sessionsProp !== undefined || isLoadingProp !== undefined;
  const feedQuery = usePublicFeedQuery();

  const isLoading = isControlled ? Boolean(isLoadingProp) : feedQuery.isLoading;
  const items = sortFeedNewestFirst(
    isControlled ? (sessionsProp ?? []) : (feedQuery.data ?? [])
  );

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100">
          Feed da Comunidade
        </h1>
        <p className="text-sm text-zinc-400">
          Sessões concluídas recentemente por jogadores com perfil público.
        </p>
      </header>

      {isLoading ? (
        <FeedSkeleton count={4} />
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.07] bg-[#13161D] p-8 text-center">
          <p className="text-sm font-medium text-zinc-200">
            Nenhuma sessão registrada no feed ainda.
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Quando jogadores registrarem sessões públicas, elas aparecerão aqui
            em ordem cronológica.
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {items.map((item) => (
            <li key={item.id}>
              <FeedSessionCard item={item} now={now} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
