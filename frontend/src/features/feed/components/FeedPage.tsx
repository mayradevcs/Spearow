import type { FeedSessionItemDto } from "../../../shared/api/types";
import { sortFeedNewestFirst, usePublicFeedQuery } from "../api/feedApi";
import { FeedSessionCard } from "./FeedSessionCard";
import { FeedSkeleton } from "./FeedSkeleton";

interface FeedPageProps {
  sessions?: FeedSessionItemDto[];
  isLoading?: boolean;
  now?: Date;
}

interface FeedViewProps {
  items: FeedSessionItemDto[];
  isLoading: boolean;
  isError?: boolean;
  now?: Date;
}

function FeedView({ items, isLoading, isError = false, now }: FeedViewProps) {
  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <header className="rounded-xl border border-white/10 bg-[#111622] p-5 sm:p-6 space-y-1.5">
        <p className="font-hud-mono text-[11px] uppercase tracking-widest text-[#38BDF8]">
          [ TELEMETRIA // FEED PÚBLICO ]
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100">
          Feed da Comunidade
        </h1>
        <p className="text-sm text-zinc-400">
          Sessões concluídas recentemente por jogadores com perfil público.
        </p>
      </header>

      {isLoading ? (
        <FeedSkeleton count={4} />
      ) : isError ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-[#111622] p-8 text-center"
        >
          <p className="text-sm font-medium text-rose-300">
            Não foi possível carregar o feed da comunidade.
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Verifique sua conexão ou tente novamente em instantes.
          </p>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#111622] p-8 text-center">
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

function ConnectedFeedPage({ now }: { now?: Date }) {
  const feedQuery = usePublicFeedQuery();
  const items = feedQuery.data ?? [];
  return (
    <FeedView
      items={items}
      isLoading={feedQuery.isLoading}
      isError={feedQuery.isError}
      now={now}
    />
  );
}

export function FeedPage({
  sessions: sessionsProp,
  isLoading: isLoadingProp,
  now,
}: FeedPageProps) {
  const isControlled = sessionsProp !== undefined || isLoadingProp !== undefined;

  if (isControlled) {
    const items = sortFeedNewestFirst(sessionsProp ?? []);
    return <FeedView items={items} isLoading={Boolean(isLoadingProp)} now={now} />;
  }

  return <ConnectedFeedPage now={now} />;
}
