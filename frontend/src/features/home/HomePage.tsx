import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type {
  AnalyticsDto,
  FriendActivityDto,
  PlayerProfileDto,
  ShelfEntryDto,
} from "../../shared/api/types";
import { formatHoursDecimal, getFirstName } from "../../shared/utils/formatters";
import { parseSessionMinutes } from "../../shared/utils/sessionTimeParser";

export interface HomePageProps {
  player: PlayerProfileDto;
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  friends: FriendActivityDto[];
  onRegisterSession: (
    entryId: string,
    payload: { percentageReached: number; minutesPlayed: number | null; note: string | null }
  ) => Promise<void>;
  onStartGame: (entryId: string) => Promise<void>;
  onAddRecommendation: (gameId: string) => Promise<void>;
}

export function HomePage({
  player,
  shelf,
  analytics,
  friends,
  onRegisterSession,
  onStartGame,
  onAddRecommendation,
}: HomePageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const isNewView = searchParams.get("visao") === "novo" || shelf.length === 0;
  const [openSessionId, setOpenSessionId] = useState<string | null>(null);
  const [pct, setPct] = useState("0");
  const [hours, setHours] = useState("");
  const [note, setNote] = useState("");

  const firstName = getFirstName(player.displayName);
  const playingNow = shelf.filter((s) => s.status === "jogando-agora");
  const wantToPlay = shelf.filter((s) => s.status === "quero-jogar");

  const greetingText = isNewView
    ? `Bem-vindo, ${firstName}! Sua estante está vazia.`
    : analytics.todaySummary.totalMinutes > 0
      ? `Hoje você já registrou ${formatHoursDecimal(analytics.todaySummary.totalMinutes)} de campanha.`
      : "Você ainda não registrou nenhuma sessão hoje.";

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
        <div>
          <h1 className="text-xl font-bold text-zinc-100">Olá, {firstName}</h1>
          <p className="text-sm text-zinc-400 mt-1">{greetingText}</p>
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-zinc-950 p-1 border border-zinc-800 text-xs">
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className={`px-3 py-1.5 rounded-md font-medium ${
              !isNewView ? "bg-violet-600 text-white" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Minha Home
          </button>
          <button
            type="button"
            onClick={() => setSearchParams({ visao: "novo" })}
            className={`px-3 py-1.5 rounded-md font-medium ${
              isNewView ? "bg-violet-600 text-white" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Sem cadastros
          </button>
        </div>
      </section>

      {isNewView ? (
        <section
          data-testid="community_invite_card"
          className="rounded-2xl border border-violet-500/30 bg-gradient-to-br from-violet-950/40 via-zinc-900 to-zinc-900 p-6 space-y-5"
        >
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">
              Comece seu diário de campanhas no Spearow
            </h2>
            <p className="text-sm text-zinc-400 mt-1">
              Registre apenas jogos com história fechada, acompanhe seu progresso manual e veja o que seus amigos estão jogando.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/catalogo"
              className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white"
            >
              Cadastrar meu primeiro jogo
            </Link>
            <Link
              to="/perfil?aba=amigos"
              className="px-4 py-2 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-sm font-medium text-zinc-200"
            >
              Conhecer a comunidade
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            {friends.slice(0, 3).map((f) => (
              <div key={f.id} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
                <p className="text-sm font-semibold text-zinc-200">{f.displayName}</p>
                <p className="text-xs text-violet-300 mt-0.5">{f.currentGameTitle}</p>
                <p className="text-xs text-zinc-400 mt-1">{f.lastActivityText}</p>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <>
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
              <h2 className="text-xs uppercase tracking-wider text-zinc-400 font-semibold">
                Sessão de hoje
              </h2>
              <p className="text-2xl font-bold text-violet-300 mt-1">
                {formatHoursDecimal(analytics.todaySummary.totalMinutes)}
              </p>
              <p className="text-xs text-zinc-400 mt-1">
                {analytics.todaySummary.gameTitles.length > 0
                  ? analytics.todaySummary.gameTitles.join(", ")
                  : "Nenhuma sessão registrada hoje"}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
              <h2 className="text-xs uppercase tracking-wider text-zinc-400 font-semibold">
                Sessão de ontem
              </h2>
              <p className="text-2xl font-bold text-fuchsia-300 mt-1">
                {formatHoursDecimal(analytics.yesterdaySummary.totalMinutes)}
              </p>
              <p className="text-xs text-zinc-400 mt-1">
                {analytics.yesterdaySummary.gameTitles.length > 0
                  ? analytics.yesterdaySummary.gameTitles.join(", ")
                  : "Nenhuma sessão registrada ontem"}
              </p>
            </div>
          </section>

          {analytics.recommendation && (
            <section className="rounded-xl border border-fuchsia-500/30 bg-zinc-900/70 p-4 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-fuchsia-300">
                  Recomendado para você
                </span>
                <h2 className="text-lg font-bold text-zinc-100">
                  {analytics.recommendation.title}{" "}
                  <span className="text-sm font-normal text-zinc-400">
                    ({analytics.recommendation.releaseYear} • {analytics.recommendation.genre})
                  </span>
                </h2>
                <p className="text-xs text-zinc-300">{analytics.recommendation.justification}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {analytics.recommendation.topGenres.slice(0, 3).map((g) => (
                    <span
                      key={g}
                      className="text-[11px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              </div>
              {analytics.recommendation.isFromCatalog && analytics.recommendation.gameId ? (
                <button
                  type="button"
                  onClick={() => onAddRecommendation(analytics.recommendation!.gameId!)}
                  className="px-4 py-2 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-xs font-semibold text-white shrink-0"
                >
                  Quero Jogar
                </button>
              ) : (
                <Link
                  to="/catalogo"
                  className="px-4 py-2 rounded-lg border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-100 shrink-0"
                >
                  Ver catálogo
                </Link>
              )}
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-zinc-100">Jogando</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {playingNow.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-3"
                >
                  <div className="flex gap-3">
                    <img
                      src={entry.coverUrl}
                      alt={entry.title}
                      className="h-20 w-14 rounded-lg object-cover bg-zinc-800"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-zinc-100 truncate">{entry.title}</h3>
                      <p className="text-xs text-zinc-400">
                        {entry.genres.join(", ")} • {entry.releaseYear} • {entry.platform}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="text-violet-300 font-semibold">
                          {entry.percentageReached}%
                        </span>
                        <span className="text-zinc-400">
                          {formatHoursDecimal(entry.totalMinutes)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-zinc-800 mt-1 overflow-hidden">
                        <div
                          className="h-full bg-violet-500"
                          style={{ width: `${entry.percentageReached}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  {entry.lastNote && (
                    <p className="text-xs text-zinc-400 italic">“{entry.lastNote}”</p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (openSessionId === entry.id) {
                        setOpenSessionId(null);
                      } else {
                        setPct(String(entry.percentageReached));
                        setOpenSessionId(entry.id);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-violet-600/20 text-violet-300 border border-violet-500/30 text-xs font-medium"
                  >
                    Registrar sessão
                  </button>
                  {openSessionId === entry.id && (
                    <form
                      className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-zinc-800"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await onRegisterSession(entry.id, {
                          percentageReached: Math.max(0, Math.min(100, Number(pct) || 0)),
                          minutesPlayed: parseSessionMinutes(hours),
                          note: note.trim() || null,
                        });
                        setHours("");
                        setNote("");
                        setOpenSessionId(null);
                      }}
                    >
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={pct}
                        onChange={(e) => setPct(e.target.value)}
                        placeholder="%"
                        className="rounded bg-zinc-950 border border-zinc-700 px-2 py-1 text-xs"
                      />
                      <input
                        type="text"
                        value={hours}
                        onChange={(e) => setHours(e.target.value)}
                        placeholder="Horas hoje"
                        className="rounded bg-zinc-950 border border-zinc-700 px-2 py-1 text-xs"
                      />
                      <input
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Anotação"
                        className="rounded bg-zinc-950 border border-zinc-700 px-2 py-1 text-xs"
                      />
                      <button
                        type="submit"
                        className="sm:col-span-3 rounded bg-violet-600 py-1 text-xs font-semibold text-white"
                      >
                        Salvar
                      </button>
                    </form>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-zinc-100">Quero Jogar</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {wantToPlay.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-200 truncate">{entry.title}</p>
                    <p className="text-xs text-zinc-400">{entry.platform}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartGame(entry.id)}
                    className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white shrink-0"
                  >
                    Começar
                  </button>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
