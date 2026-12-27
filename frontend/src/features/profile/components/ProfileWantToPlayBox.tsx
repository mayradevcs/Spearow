import { coverSrcSet } from "../../../shared/lib/formatters";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, ArrowRight, Gamepad2, Play } from "lucide-react";
import { SectionTitle } from "./SectionTitle";
import type { ShelfEntryDto } from "../../../shared/api/types";

export interface ProfileWantToPlayBoxProps {
  wantToPlayList: ShelfEntryDto[];
  /** Falso no perfil de outra pessoa: sem atalhos para a estante e o catálogo de quem está vendo. */
  showViewAllLink?: boolean;
  isLoading?: boolean;
  onStartGame?: (entryId: string) => Promise<void>;
  onOpenCampaignDrawer?: (entry: ShelfEntryDto) => void;
}

const SETA = "rounded-sm p-1 text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-40";

export function ProfileWantToPlayBox({
  wantToPlayList,
  showViewAllLink = true,
  isLoading = false,
  onStartGame,
  onOpenCampaignDrawer,
}: ProfileWantToPlayBoxProps) {
  const [startingEntryId, setStartingEntryId] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollState, setScrollState] = useState({ canPrev: false, canNext: false });

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const canPrev = el.scrollLeft > 1;
    const canNext = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setScrollState((s) =>
      s.canPrev === canPrev && s.canNext === canNext ? s : { canPrev, canNext }
    );
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScrollState();
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateScrollState, isLoading, wantToPlayList.length]);

  const scrollByPage = (direction: 1 | -1) => {
    const el = scrollRef.current;
    el?.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  };

  const start = async (entry: ShelfEntryDto) => {
    if (!onStartGame) return;
    setStartingEntryId(entry.id);
    setStartError(null);
    try {
      await onStartGame(entry.id);
    } catch {
      setStartError(`Não foi possível iniciar ${entry.title}.`);
    } finally {
      setStartingEntryId(null);
    }
  };
  return (
    <section
      data-testid="profile-want-to-play-box"
      className="flex flex-col gap-4"
    >
      <SectionTitle titulo="Quero Jogar" total={wantToPlayList.length} para={showViewAllLink ? "/estante/quero-jogar" : undefined}>
        {(scrollState.canPrev || scrollState.canNext) && (
          <>
            <button type="button" aria-label="Jogos anteriores" disabled={!scrollState.canPrev} onClick={() => scrollByPage(-1)} className={SETA}>
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button type="button" aria-label="Próximos jogos" disabled={!scrollState.canNext} onClick={() => scrollByPage(1)} className={SETA}>
              <ArrowRight className="h-4 w-4" />
            </button>
          </>
        )}
      </SectionTitle>
      {startError && (
        <p role="alert" className="text-xs text-rose-300">
          {startError}
        </p>
      )}
        {isLoading ? (
          <div role="status" aria-label="Carregando Quero Jogar" className="flex gap-4 overflow-hidden">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="aspect-[2/3] w-32 shrink-0 animate-pulse rounded-md bg-white/[0.04] sm:w-40" />
            ))}
          </div>
        ) : wantToPlayList.length === 0 ? (
          <p className="text-xs text-slate-400">
            Nenhum jogo na fila.{" "}
            {showViewAllLink && (
              <Link to="/catalogo" className="text-[#C4B5FD] transition-colors hover:text-[#D8B4FE]">
              Escolher no Catálogo →
            </Link>
            )}
          </p>
        ) : (
          <div
            ref={scrollRef}
            onScroll={updateScrollState}
            className="flex gap-4 overflow-x-auto pt-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {wantToPlayList.map((entry) => (
              <div key={entry.id} className="w-32 shrink-0 sm:w-40">
                <div className="relative aspect-[2/3] w-full overflow-hidden rounded-md bg-[#111622] transition-all duration-200 hover:-translate-y-0.5">
                  {onOpenCampaignDrawer ? (
                    <button
                      type="button"
                      onClick={() => onOpenCampaignDrawer(entry)}
                      aria-label={`Ver save slots de ${entry.title}`}
                      className="block h-full w-full cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A78BFA]"
                    >
                      {entry.coverUrl ? (
                        <img
                          loading="lazy"
                          decoding="async"
                          src={entry.coverUrl}
                          srcSet={coverSrcSet(entry.coverUrl)}
                          alt={entry.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-400">
                          <Gamepad2 className="h-5 w-5" />
                        </div>
                      )}
                    </button>
                  ) : entry.coverUrl ? (
                    <img
                      loading="lazy"
                      decoding="async"
                      src={entry.coverUrl}
                      srcSet={coverSrcSet(entry.coverUrl)}
                      alt={entry.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-slate-400">
                      <Gamepad2 className="h-5 w-5" />
                    </div>
                  )}
                </div>
                <p
                  title={entry.title}
                  className="mt-2 truncate text-sm font-semibold text-[#F8FAFC]"
                >
                  {entry.title}
                </p>
                <p className="font-hud-mono truncate text-xs text-slate-400">
                  {[entry.platform, entry.releaseYear > 0 ? entry.releaseYear : null]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {onStartGame && (
                  <button
                    type="button"
                    disabled={startingEntryId === entry.id}
                    onClick={() => void start(entry)}
                    aria-label={`Iniciar ${entry.title}`}
                    className="font-hud-mono mt-1 inline-flex items-center gap-1 text-xs text-[#34D399] transition-[filter] hover:brightness-125 disabled:opacity-50"
                  >
                    <Play className="h-2.5 w-2.5 fill-current" />
                    Iniciar
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
    </section>
  );
}
