import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import type {
  AnalyticsDto,
  AvatarColor,
  FriendActivityDto,
  PlayerProfileDto,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../shared/api/types";
import {
  formatDurationCompact,
  formatHoursDecimal,
  formatRelativeDate,
  getAvatarInitials,
} from "../../shared/utils/formatters";
import { ShelfEntryCard } from "../../shared/ui/ShelfEntryCard";

export interface ProfilePageProps {
  player: PlayerProfileDto;
  shelf: ShelfEntryDto[];
  analytics: AnalyticsDto;
  friends: FriendActivityDto[];
  onUpdateProfile: (payload: {
    displayName: string;
    username: string;
    bio: string;
    favoritePlatform: string;
    avatarColor: AvatarColor;
  }) => Promise<void>;
  onToggleFriend: (friendId: string, currentlyFriend: boolean) => Promise<void>;
  onStartGame: (entryId: string) => Promise<void>;
  onRegisterSession: (
    entryId: string,
    payload: { percentageReached: number; minutesPlayed: number | null; note: string | null }
  ) => Promise<void>;
  onCompleteGame: (
    entryId: string,
    payload: {
      completedMainStory: boolean;
      completed100Percent: boolean;
      completionYear: number | null;
    }
  ) => Promise<void>;
  onMoveStatus: (entryId: string, status: Exclude<ShelfStatusSlug, "finalizados">) => Promise<void>;
}

const PLATFORMS = [
  "PC",
  "PlayStation 5",
  "PlayStation 4",
  "Nintendo Switch",
  "Xbox Series X|S",
  "Emulador",
];

const COLORS: { value: AvatarColor; label: string }[] = [
  { value: "violet", label: "Roxo" },
  { value: "fuchsia", label: "Fúcsia" },
  { value: "indigo", label: "Índigo" },
  { value: "emerald", label: "Esmeralda" },
];

export function ProfilePage({
  player,
  shelf,
  analytics,
  friends,
  onUpdateProfile,
  onToggleFriend,
  onStartGame,
  onRegisterSession,
  onCompleteGame,
  onMoveStatus,
}: ProfilePageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("aba") ?? "geral";

  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState(player.displayName);
  const [username, setUsername] = useState(player.username);
  const [bio, setBio] = useState(player.bio ?? "");
  const [favoritePlatform, setFavoritePlatform] = useState(player.favoritePlatform ?? "PC");
  const [avatarColor, setAvatarColor] = useState<AvatarColor>(player.avatarColor);

  const connectedFriends = friends.filter((f) => f.isFriend);
  const discoverFriends = friends.filter((f) => !f.isFriend);

  return (
    <div className="space-y-6">
      {/* Cabeçalho do Perfil */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center text-xl font-bold text-white">
              {getAvatarInitials(player.displayName)}
            </div>
            <div>
              <h1 className="text-xl font-bold text-zinc-100">{player.displayName}</h1>
              <p className="text-sm text-violet-300">@{player.username}</p>
              {player.bio && <p className="text-xs text-zinc-300 mt-1">{player.bio}</p>}
              <div className="flex flex-wrap gap-3 text-xs text-zinc-400 mt-2">
                {player.favoritePlatform && <span>Plataforma: {player.favoritePlatform}</span>}
                {analytics.dominantGenre && <span>Gênero favorito: {analytics.dominantGenre}</span>}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="px-3 py-1.5 rounded-lg border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200"
          >
            Editar perfil
          </button>
        </div>

        {editing && (
          <form
            className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-zinc-800 text-xs"
            onSubmit={async (e) => {
              e.preventDefault();
              await onUpdateProfile({
                displayName,
                username,
                bio,
                favoritePlatform,
                avatarColor,
              });
              setEditing(false);
            }}
          >
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Nome de exibição"
              className="rounded bg-zinc-950 border border-zinc-700 px-3 py-2"
            />
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Handle"
              className="rounded bg-zinc-950 border border-zinc-700 px-3 py-2"
            />
            <input
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Bio"
              className="sm:col-span-2 rounded bg-zinc-950 border border-zinc-700 px-3 py-2"
            />
            <select
              value={favoritePlatform}
              onChange={(e) => setFavoritePlatform(e.target.value)}
              className="rounded bg-zinc-950 border border-zinc-700 px-3 py-2"
            >
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              value={avatarColor}
              onChange={(e) => setAvatarColor(e.target.value as AvatarColor)}
              className="rounded bg-zinc-950 border border-zinc-700 px-3 py-2"
            >
              {COLORS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="sm:col-span-2 rounded bg-violet-600 hover:bg-violet-500 py-2 font-semibold text-white"
            >
              Salvar alterações
            </button>
          </form>
        )}
      </section>

      {/* 5 Cards Resumo Clicáveis */}
      <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => setSearchParams({ aba: "jogos" })}
          className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 text-left hover:border-violet-500/40"
        >
          <p className="text-xs text-zinc-400">Jogando</p>
          <p className="text-lg font-bold text-zinc-100">
            {analytics.countsByStatus["jogando-agora"]}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setSearchParams({ aba: "jogos" })}
          className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 text-left hover:border-violet-500/40"
        >
          <p className="text-xs text-zinc-400">Quero Jogar</p>
          <p className="text-lg font-bold text-zinc-100">
            {analytics.countsByStatus["quero-jogar"]}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setSearchParams({ aba: "jogos" })}
          className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 text-left hover:border-violet-500/40"
        >
          <p className="text-xs text-zinc-400">Finalizados</p>
          <p className="text-lg font-bold text-emerald-300">
            {analytics.countsByStatus.finalizados}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setSearchParams({ aba: "sessoes" })}
          className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 text-left hover:border-violet-500/40"
        >
          <p className="text-xs text-zinc-400">Horas totais</p>
          <p className="text-lg font-bold text-violet-300">
            {formatHoursDecimal(analytics.totalMinutes)}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setSearchParams({ aba: "amigos" })}
          className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 text-left hover:border-violet-500/40"
        >
          <p className="text-xs text-zinc-400">Amigos</p>
          <p className="text-lg font-bold text-fuchsia-300">{connectedFriends.length}</p>
        </button>
      </section>

      {/* Abas Internas */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-800 pb-2 text-sm">
        {[
          { key: "geral", label: "Visão geral" },
          { key: "jogos", label: "Jogando & Fila" },
          { key: "amigos", label: "Amigos" },
          { key: "sessoes", label: "Sessões" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setSearchParams(tab.key === "geral" ? {} : { aba: tab.key })}
            className={`px-3 py-1.5 rounded-lg font-medium ${
              activeTab === tab.key
                ? "bg-violet-600/20 text-violet-200 border border-violet-500/30"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "geral" && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-2">
            <h2 className="text-sm font-semibold text-zinc-200">Jogando agora</h2>
            {shelf
              .filter((s) => s.status === "jogando-agora")
              .map((s) => (
                <div key={s.id} className="text-xs flex justify-between text-zinc-300">
                  <span>{s.title}</span>
                  <span>{s.percentageReached}%</span>
                </div>
              ))}
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-2">
            <h2 className="text-sm font-semibold text-zinc-200">Quero Jogar</h2>
            {shelf
              .filter((s) => s.status === "quero-jogar")
              .map((s) => (
                <div key={s.id} className="text-xs flex items-center justify-between text-zinc-300">
                  <span>{s.title}</span>
                  <button
                    type="button"
                    onClick={() => onStartGame(s.id)}
                    className="px-2 py-0.5 rounded bg-emerald-600 text-white font-medium"
                  >
                    Começar
                  </button>
                </div>
              ))}
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-2">
            <h2 className="text-sm font-semibold text-zinc-200">Sessões recentes</h2>
            {analytics.recentSessions.slice(0, 4).map((s) => (
              <div key={s.id} className="text-xs flex justify-between text-zinc-300">
                <span>
                  {s.gameTitle} ({s.percentageReached}%)
                </span>
                <span className="text-zinc-400">
                  {formatRelativeDate(s.sessionDate, analytics.todayDate)}
                </span>
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-2">
            <h2 className="text-sm font-semibold text-zinc-200">Amigos na comunidade</h2>
            {connectedFriends.slice(0, 3).map((f) => (
              <div key={f.id} className="text-xs text-zinc-300">
                <span className="font-semibold">{f.displayName}</span> • {f.currentGameTitle}
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === "jogos" && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {shelf
            .filter((s) => s.status !== "abandonados")
            .map((entry) => (
              <ShelfEntryCard
                key={entry.id}
                entry={entry}
                todayDate={analytics.todayDate}
                onRegisterSession={onRegisterSession}
                onCompleteGame={onCompleteGame}
                onMoveStatus={onMoveStatus}
              />
            ))}
        </section>
      )}

      {activeTab === "amigos" && (
        <section className="space-y-6">
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-zinc-200">Amigos</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {connectedFriends.map((f) => (
                <div
                  key={f.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 flex items-start justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-zinc-100">{f.displayName}</p>
                    <p className="text-xs text-violet-300">
                      {f.currentGameTitle}
                      {f.currentGameGenre ? ` • ${f.currentGameGenre}` : ""}
                      {f.currentGameProgressPct !== null ? ` (${f.currentGameProgressPct}%)` : ""}
                    </p>
                    <p className="text-xs text-zinc-400 mt-1">{f.lastActivityText}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleFriend(f.id, true)}
                    className="px-3 py-1 rounded-lg border border-zinc-700 bg-zinc-800 text-xs text-zinc-200"
                  >
                    Amigo
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-zinc-200">Descobrir na comunidade</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {discoverFriends.map((f) => (
                <div
                  key={f.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 flex items-start justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-zinc-100">{f.displayName}</p>
                    <p className="text-xs text-violet-300">
                      {f.currentGameTitle}
                      {f.currentGameGenre ? ` • ${f.currentGameGenre}` : ""}
                      {f.currentGameProgressPct !== null ? ` (${f.currentGameProgressPct}%)` : ""}
                    </p>
                    <p className="text-xs text-zinc-400 mt-1">{f.lastActivityText}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleFriend(f.id, false)}
                    className="px-3 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
                  >
                    Adicionar
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === "sessoes" && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
              <p className="text-xs text-zinc-400">Hoje</p>
              <p className="text-lg font-bold text-zinc-100">
                {formatHoursDecimal(analytics.todaySummary.totalMinutes)}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
              <p className="text-xs text-zinc-400">Ontem</p>
              <p className="text-lg font-bold text-zinc-100">
                {formatHoursDecimal(analytics.yesterdaySummary.totalMinutes)}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
              <p className="text-xs text-zinc-400">Média por sessão</p>
              <p className="text-lg font-bold text-zinc-100">
                {formatDurationCompact(analytics.averageMinutesPerSession)}
              </p>
            </div>
          </div>

          <ul className="space-y-2">
            {analytics.recentSessions.map((s) => (
              <li
                key={s.id}
                className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 flex justify-between text-xs text-zinc-300"
              >
                <span>
                  <strong>{s.gameTitle}</strong> • {s.percentageReached}%
                  {s.note ? ` — ${s.note}` : ""}
                </span>
                <span className="text-zinc-400">
                  {formatRelativeDate(s.sessionDate, analytics.todayDate)}
                  {s.minutesPlayed ? ` • ${formatDurationCompact(s.minutesPlayed)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
