import { useEffect, useState, type CSSProperties } from "react";
import { useSearchParams } from "react-router";
import { useFeedQuery } from "../api/feedApi";
import { FeedEvent } from "./FeedEvent";
import { buildEvents } from "./feedEvents";

const CARDS_POR_VEZ = 25;

function Message({ title, text, alert = false }: { title: string; text: string; alert?: boolean }) {
  return (
    <div role={alert ? "alert" : undefined} className="py-10 text-center">
      <p className={`text-sm font-medium ${alert ? "text-rose-300" : "text-zinc-200"}`}>{title}</p>
      <p className="mt-1 text-xs text-zinc-400">{text}</p>
    </div>
  );
}

export function FeedPage() {
  const { data = [], isLoading, isError, refetch } = useFeedQuery();
  const [searchParams] = useSearchParams();
  const atividade = searchParams.get("atividade");
  const acao = searchParams.get("acao");
  const [visiveis, setVisiveis] = useState(CARDS_POR_VEZ);
  const eventos = buildEvents(data);
  const alvo = eventos.findIndex((entries) =>
    entries.some((entry) =>
      [entry, ...(entry.absorbed ?? [])].some((item) => item.id === atividade && item.action === acao)
    )
  );
  const limite = Math.max(visiveis, Math.ceil((alvo + 1) / CARDS_POR_VEZ) * CARDS_POR_VEZ);

  useEffect(() => {
    if (atividade) void refetch();
  }, [atividade, acao, refetch]);

  return (
    <section className="mx-auto max-w-4xl">
      <header className="linha-some flex flex-wrap items-baseline justify-between gap-3 pb-3">
        <h1 className="text-xl font-bold tracking-tight text-zinc-100 sm:text-2xl">Feed dos Amigos</h1>
        <p className="font-hud-mono text-xs text-slate-400">últimos 14 dias</p>
      </header>
      {isLoading ? (
        <p role="status" className="py-10 text-center text-sm text-zinc-400">
          Carregando…
        </p>
      ) : isError ? (
        <Message alert title="Não foi possível carregar o feed dos amigos." text="Tente novamente em instantes." />
      ) : data.length === 0 ? (
        <Message title="Nenhuma novidade nos últimos 14 dias." text="O que seus amigos jogarem aparece aqui." />
      ) : (
        <>
          <ul className="pt-2">
            {eventos.slice(0, limite).map((entries, index) => (
              <FeedEvent key={`${entries[0]!.action}-${entries[0]!.id}`} entries={entries} target={index === alvo} />
            ))}
          </ul>
          {eventos.length > limite && (
            <div className="flex justify-center py-6">
              <button type="button" onClick={() => setVisiveis(limite + CARDS_POR_VEZ)} className="botao-principal cursor-pointer px-8 py-2 text-sm font-semibold" style={{ "--cor": "#C4B5FD" } as CSSProperties}>
                Ver mais
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
