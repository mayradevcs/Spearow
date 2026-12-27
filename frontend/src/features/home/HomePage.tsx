import { Link } from "react-router";
import { Play } from "lucide-react";
import { ROUTES } from "../../app/routes/paths";
import { DEFAULT_FEATURED, useCommunityHighlightsQuery } from "../../shared/api/highlightsApi";
import { useDlcMarks, useSaveDlcMark } from "../../shared/dlc/dlcApi";
import { dlcEntries, type ShelfEntryWithDlc } from "../../shared/dlc/dlcEntries";
import type { FriendActivityDto, ShelfEntryDto, ShelfStatusSlug } from "../../shared/api/types";
import { GameDossierModal, type GameDossierModalProps } from "../catalog";
import { useUpcomingGamesQuery } from "../games";
import { Checkpoint, ShelfCardCoverButton, ShelfModals, useShelfActions } from "../shelf";
import { CommunityTopGames } from "./components/CommunityTopGames";
import { FeaturedGame, type FeaturedGameProps } from "./components/FeaturedGame";
import { FriendsActivity } from "./components/FriendsActivity";
import { HomeEmptyOnboarding } from "./components/HomeEmptyOnboarding";
import { Roulette } from "./components/Roulette";
import { HomeSection } from "./components/HomeSection";
import { UpcomingGames } from "./components/UpcomingGames";
import { findOnShelf } from "./lib/toCatalogGame";
import { useGameViewer } from "./lib/useGameViewer";

export interface HomePageProps {
  shelf: ShelfEntryDto[];
  friends: FriendActivityDto[];
  isShelfLoading?: boolean;
  isShelfError?: boolean;
  onRetryShelf?: () => void;
  onCompleteGame?: (
    entryId: string,
    payload: { completed100Percent: boolean; completionYear: number | null; platform?: string }
  ) => Promise<void>;
  onMoveStatus?: (entryId: string, status: Exclude<ShelfStatusSlug, "finalizados">) => Promise<void>;
  onSearchIgdb: FeaturedGameProps["onSearchIgdb"];
  onAddToShelf: GameDossierModalProps["onAddToShelf"];
  onOpenCommandPalette?: () => void;
}

const quietLink = "font-hud-mono text-xs uppercase tracking-wider text-zinc-400 hover:text-white";

export function HomePage({
  shelf: shelfProp,
  friends,
  isShelfLoading = false,
  isShelfError = false,
  onRetryShelf,
  onCompleteGame,
  onMoveStatus,
  onSearchIgdb,
  onAddToShelf,
  onOpenCommandPalette,
}: HomePageProps) {
  const actions = useShelfActions({ shelfProp, onCompleteGame, onMoveStatus });
  const shelf = actions.effectiveShelf;
  const { viewedGame, viewGame, viewCatalogGame, closeViewer } = useGameViewer(shelf);
  const { data: highlights, isPending: isHighlightPending } = useCommunityHighlightsQuery();
  const { data: upcoming = [] } = useUpcomingGamesQuery();
  // Uma DLC em aberto aparece com capa própria, ao lado do jogo base.
  const marks = useDlcMarks();
  const saveDlc = useSaveDlcMark();
  const playable: ShelfEntryWithDlc[] = [...shelf, ...dlcEntries(shelf, marks)];
  const playing = playable
    .filter((e) => e.status === "jogando-agora")
    .sort((a, b) => (b.lastSessionDate ?? "").localeCompare(a.lastSessionDate ?? ""));
  const current = playing[0];

  const open = (entry: ShelfEntryDto) => actions.setDrawerGameId(entry.gameId);
  const play = async (entry: ShelfEntryWithDlc) => {
    if (entry.status !== "quero-jogar") return actions.setSessionModalEntry(entry);
    if (!entry.dlc) return actions.handleCardMoveStatus(entry, "jogando-agora");
    await saveDlc.mutateAsync({ runId: entry.dlc.runId, igdbId: entry.dlc.igdbId, status: "jogando-agora" });
  };

  if (isShelfError) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 py-10 text-sm text-rose-300">
        <span>Não foi possível carregar sua estante.</span>
        {onRetryShelf && (
          <button type="button" onClick={onRetryShelf} className="underline hover:text-white">
            Tentar de novo
          </button>
        )}
      </div>
    );
  }
  if (isShelfLoading && shelf.length === 0) return null;

  return (
    <div className="pb-10 [&_button:not(:disabled)]:cursor-pointer">
      {/* Espera saber qual é o destaque, para não mostrar um jogo e trocar por outro. */}
      {isHighlightPending ? (
        <div className="h-[420px] xl:h-[620px]" />
      ) : (
        <FeaturedGame game={highlights?.game ?? DEFAULT_FEATURED} shelf={shelf} numbers={highlights?.featured} onOpen={open} onSearchIgdb={onSearchIgdb} onAddToShelf={onAddToShelf} />
      )}

      {/* Em telas grandes, Amigos vai para o lado; a coluna principal mantém o tamanho. */}
      <div className="mx-auto mt-12 grid max-w-4xl gap-12 2xl:max-w-[84rem] 2xl:grid-cols-[minmax(0,56rem)_minmax(0,1fr)] 2xl:items-start">
        <div className="min-w-0 space-y-12">
        {shelf.length === 0 ? (
          <HomeEmptyOnboarding friends={friends} onOpenCommandPalette={onOpenCommandPalette} />
        ) : (
          <>
            <HomeSection
              title="Continuar"
              aside={
                <Link to={ROUTES.SHELF_DEFAULT} className={quietLink}>
                  Ver todos ({playing.length}) →
                </Link>
              }
            >
              {!current ? (
                <p className="text-sm text-zinc-400">Nenhum jogo em andamento.</p>
              ) : (
                <article className="flex gap-4">
                  <ShelfCardCoverButton
                    entry={current}
                    onOpenCampaignDrawer={open}
                    className="peer group aspect-[3/4] w-24 shrink-0 self-start overflow-hidden rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] sm:w-28"
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-3 peer-hover:[&>button:first-child]:text-[#D8B4FE]">
                    <button type="button" onClick={() => open(current)} className="text-left text-xl font-bold text-white hover:text-[#D8B4FE]">
                      {current.title}
                    </button>
                    {current.dlc && <p className="-mt-2 text-sm text-zinc-300">DLC de {current.dlc.baseTitle}</p>}
                    <Checkpoint entry={current} onOpen={open} />
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => actions.setSessionModalEntry(current)}
                        className="botao-principal inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2 text-xs font-semibold [--cor:#a78bfa]"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Registrar jogatina
                      </button>
                    </div>
                  </div>
                </article>
              )}
            </HomeSection>

            {highlights && highlights.topGames.length > 0 && (
              <HomeSection
                title="Mais jogados pela comunidade"
                aside={<span className="font-hud-mono text-xs uppercase tracking-wider text-zinc-400">Últimos 30 dias</span>}
              >
                <CommunityTopGames games={highlights.topGames} onViewGame={(game) => void viewGame(game)} />
              </HomeSection>
            )}

            {upcoming.length > 0 && (
              <UpcomingGames
                games={upcoming}
                shelf={shelf}
                onViewGame={viewCatalogGame}
                onOpen={open}
                onAddToShelf={onAddToShelf}
              />
            )}

            <HomeSection title="O que eu vou jogar hoje?">
              <Roulette
                jogos={playable}
                onAbrir={open}
                onJogar={play}
                // A ficha é sempre a do jogo base.
                onVer={(entry) => void viewGame(shelf.find((base) => base.gameId === entry.gameId) ?? entry)}
              />
            </HomeSection>
          </>
        )}
        </div>

        <HomeSection
          title="Amigos"
          aside={
            <Link to={ROUTES.FEED} className={quietLink}>
              Ver feed →
            </Link>
          }
        >
          <FriendsActivity
            onViewGame={(item) =>
              void viewGame({ gameId: item.gameId, title: item.gameTitle, coverUrl: item.gameCoverUrl, platform: item.platform })
            }
          />
        </HomeSection>
      </div>

      <GameDossierModal
        game={viewedGame}
        shelfEntry={viewedGame ? findOnShelf(shelf, viewedGame) : undefined}
        onClose={closeViewer}
        onAddToShelf={onAddToShelf}
      />
      <ShelfModals
        activeTab="jogando-agora"
        drawerEntry={actions.drawerEntry}
        sessionModalEntry={actions.sessionModalEntry}
        pausingEntry={actions.pausingEntry}
        completingEntry={actions.completingEntry}
        pendingPlatform={actions.pendingPlatform}
        onChoosePlatform={actions.handleChoosePlatform}
        onCancelPlatform={actions.cancelPendingPlatform}
        onCloseDrawer={actions.closeDrawer}
        onSetSessionModalEntry={actions.setSessionModalEntry}
        onClosePausing={() => actions.setPausingEntry(null)}
        onCloseCompleting={() => actions.setCompletingEntry(null)}
        onGameRemoved={() => actions.setDrawerGameId(null)}
        onPromotedToPlaying={() => {}}
        onCardMoveStatus={actions.handleCardMoveStatus}
        onConfirmPause={actions.handleConfirmPause}
        onConfirmCompletion={actions.handleConfirmCompletion}
      />
    </div>
  );
}
