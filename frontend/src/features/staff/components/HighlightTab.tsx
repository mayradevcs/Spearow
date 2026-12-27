import { Fragment, useState, type CSSProperties } from "react";
import { Check, ImageUp, Search } from "lucide-react";
import gtaArt from "../../../assets/gta6-arte.webp";
import { DEFAULT_FEATURED, useCommunityHighlightsQuery } from "../../../shared/api/highlightsApi";
import type { CatalogGameDto } from "../../../shared/api/types";
import { shrinkImage } from "../../../shared/lib/shrinkImage";
import { useAutoDismiss } from "../../../shared/lib/useAutoDismiss";
import { SEARCH_DEBOUNCE_MS, useDebouncedValue } from "../../../shared/lib/useDebouncedValue";
import { useGameSearchQuery } from "../../games";
import { usePublishHighlight, useTrendingGames } from "../api";

const bannerOf = (game: CatalogGameDto) => game.bannerUrl?.replace("t_screenshot_big", "t_1080p") ?? null;

/** O topo do Início como vai ficar; só publica quando mandar. */
export function HighlightTab() {
  const current = useCommunityHighlightsQuery().data?.game ?? DEFAULT_FEATURED;
  const trending = useTrendingGames();
  const publish = usePublishHighlight();
  const [game, setGame] = useState<CatalogGameDto | null>(null);
  const [upload, setUpload] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [fileError, setFileError] = useState(false);
  const term = useDebouncedValue(text, SEARCH_DEBOUNCE_MS);
  const search = useGameSearchQuery(term, true);
  const found = text.trim() ? (search.data ?? []).slice(0, 6) : [];
  useAutoDismiss(publish.isSuccess || publish.isError, publish.reset);

  const title = game?.title ?? current.title;
  const art = upload ?? (game ? bannerOf(game) : (current.artUrl ?? gtaArt));
  const changed = game !== null || upload !== null;
  const igdbId = game?.igdbId ?? current.igdbId;

  const choose = (next: CatalogGameDto) => {
    setGame(next);
    setUpload(null);
    setText("");
  };
  const discard = () => {
    setGame(null);
    setUpload(null);
  };
  const sendArt = async (file: File) => {
    setFileError(false);
    try {
      setUpload(await shrinkImage(file, 1600, 900));
    } catch {
      setFileError(true);
    }
  };

  return (
    <div className="space-y-4">
      <label className="group relative block cursor-pointer">
        {art ? (
          <img src={art} alt="Banner do Início" className="h-72 w-full object-cover object-top [mask-image:linear-gradient(to_bottom,black_55%,transparent)]" />
        ) : (
          <span className="flex h-72 w-full items-center justify-center border border-dashed border-white/25 text-sm text-zinc-400">Este jogo não tem banner. Clique para enviar uma arte.</span>
        )}
        <span className="hud-cut-sm font-hud-mono absolute right-3 top-3 inline-flex items-center gap-1.5 bg-[#06070A] px-3 py-2 text-xs text-white group-hover:bg-[#8B5CF6]">
          <ImageUp className="h-3.5 w-3.5" /> Trocar arte
        </span>
        <span className="absolute inset-x-0 bottom-2 text-center">
          <span className="font-hud-mono block text-xs uppercase tracking-wider text-[#D8B4FE]">Jogo do momento</span>
          <span className="block text-3xl font-bold text-white">{title}</span>
        </span>
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && void sendArt(e.target.files[0])} />
      </label>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative w-full max-w-sm">
          <label className="hud-cut-sm flex items-center gap-2 bg-white/[0.06] px-3 py-2">
            <Search className="h-4 w-4 text-zinc-400" />
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Buscar o jogo do momento no catálogo..." className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none" />
          </label>
          {found.length > 0 && (
            <ul className="absolute top-full z-50 w-full bg-[#111622] py-1">
              {found.map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => choose(item)} className="flex w-full items-center gap-3 px-3 py-1.5 text-left text-sm text-white hover:bg-white/[0.08]">
                    <img src={item.coverUrl} alt="" className="h-10 w-7 object-cover" />
                    {item.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="font-hud-mono flex flex-wrap items-center gap-4 text-xs">
          {publish.isSuccess && <span role="status" className="inline-flex items-center gap-1 text-emerald-300"><Check className="h-3.5 w-3.5" /> No ar</span>}
          {publish.isError && <span role="alert" className="text-rose-300">{publish.error.message}</span>}
          {fileError && <span role="alert" className="text-rose-300">Não foi possível ler a imagem.</span>}
          {changed && !igdbId && <span className="text-zinc-400">Escolha o jogo para publicar a arte.</span>}
          {changed && <button type="button" onClick={discard} className="text-zinc-400 hover:text-white">Descartar</button>}
          <button
            type="button"
            disabled={!changed || !art || !igdbId || publish.isPending}
            onClick={() => publish.mutate({ igdbId, artDataUrl: upload ?? undefined }, { onSuccess: discard })}
            style={{ "--cor": "#C4B5FD" } as CSSProperties}
            className="botao-principal px-5 py-2 font-semibold disabled:opacity-40"
          >
            Publicar no Início
          </button>
        </div>
      </div>

      <section className="space-y-3 pt-4">
        <header className="linha-some flex flex-wrap items-baseline justify-between gap-2 pb-2">
          <h2 className="font-hud-mono border-l-4 border-[#8B5CF6] pl-3 text-base font-medium uppercase tracking-wider text-white">Jogos do momento</h2>
          <span className="font-hud-mono text-xs text-zinc-400">lançados nos últimos 90 dias que mais gente está jogando, segundo a IGDB</span>
        </header>
        {!trending.data?.length ? (
          <p className="text-sm text-zinc-400">
            {trending.isPending ? "Carregando..." : "A IGDB não trouxe jogos agora. Use a busca."}
          </p>
        ) : (
          <ul className="grid gap-x-8 md:grid-cols-2">
            {trending.data.map((item, position) => (
              <li key={item.igdbId} className="linha-some">
                <button type="button" onClick={() => choose(item)} className="group flex w-full gap-3 py-3 text-left">
                  <img src={item.coverUrl} alt="" className="aspect-[3/4] w-16 shrink-0 self-start rounded-md object-cover group-hover:brightness-125" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-white">{item.title}</span>
                    <span className="mt-1 grid grid-cols-[5.5rem_minmax(0,1fr)] text-xs leading-5">
                      {[
                        ["Produtora", item.developer],
                        ["Gênero", item.genres?.join(", ")],
                        ["Lançou em", item.firstReleaseDate && new Date(item.firstReleaseDate).toLocaleDateString("pt-BR", { timeZone: "UTC" })],
                      ].map(([name, value]) => (
                        <Fragment key={name}>
                          <span className="font-hud-mono uppercase tracking-wider text-zinc-500">{name}</span>
                          <span className="truncate text-zinc-200">{value || "não informado"}</span>
                        </Fragment>
                      ))}
                    </span>
                    <span className="font-hud-mono mt-1 flex gap-3 text-xs">
                      <b className="text-[#C4B5FD]">{position + 1}º mais jogado</b>
                      {item.title === title && <span className="text-emerald-300">no destaque</span>}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
