import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Loader2, Search, Trash2, X } from "lucide-react";
import { useAuth } from "../../../app/AuthContext";
import { fetchCatalog } from "../../../shared/api/fetchCatalog";
import { isAbortError } from "../../../shared/api/apiClient";
import type {
  CatalogFranchiseDto,
  CatalogGameDto,
  ShelfEntryDto,
} from "../../../shared/api/types";
import { normalizeText } from "../../../shared/lib/formatters";
import { ApiError } from "../../../shared/api/apiClient";
import {
  SEARCH_DEBOUNCE_MS,
  useDebouncedValue,
} from "../../../shared/lib/useDebouncedValue";

export type FavoriteSlotKind = "favoriteGame" | "favoriteFranchise" | "guiltyPleasure";

export interface FavoriteSelectionResult {
  game?: { id: string; title: string; coverUrl?: string | null } | null;
  franchise?: { slug: string; name: string; coverUrl?: string | null } | null;
}

export interface ProfileFavoriteSelectorModalProps {
  slot: FavoriteSlotKind;
  shelf: ShelfEntryDto[];
  hasCurrentValue: boolean;
  onClose: () => void;
  onSelect: (slot: FavoriteSlotKind, result: FavoriteSelectionResult) => Promise<void>;
}

const SLOT_META: Record<
  FavoriteSlotKind,
  { title: string; placeholder: string }
> = {
  favoriteGame: {
    title: "Escolher Jogo Favorito",
    placeholder: "Buscar jogo na estante ou catálogo...",
  },
  favoriteFranchise: {
    title: "Escolher Franquia Favorita",
    placeholder: "Buscar franquia (ex: Life is Strange, Resident Evil)...",
  },
  guiltyPleasure: {
    title: "Escolher Guilty Pleasure",
    placeholder: "Buscar aquele jogo que você ama em segredo...",
  },
};

export function ProfileFavoriteSelectorModal({
  slot,
  shelf,
  hasCurrentValue,
  onClose,
  onSelect,
}: ProfileFavoriteSelectorModalProps) {
  const { apiClient } = useAuth();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [catalogGames, setCatalogGames] = useState<CatalogGameDto[]>([]);
  const [franchises, setFranchises] = useState<CatalogFranchiseDto[]>([]);
  const [error, setError] = useState<string | null>(null);

  const isFranchise = slot === "favoriteFranchise";
  const serverQuery = isFranchise ? debouncedQuery.trim() : "";

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const qs = serverQuery ? `?q=${encodeURIComponent(serverQuery)}` : "";
    const request = isFranchise
      ? apiClient.get<CatalogFranchiseDto[]>(`/api/catalog/franchises${qs}`, { signal: controller.signal })
      : fetchCatalog(apiClient, controller.signal);

    request
      .then((data) => {
        if (isFranchise) setFranchises((data as CatalogFranchiseDto[]) ?? []);
        else setCatalogGames((data as CatalogGameDto[]) ?? []);
      })
      .catch((err) => {
        if (!isAbortError(err)) setError("Não foi possível carregar as opções.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [isFranchise, serverQuery, apiClient]);

  const items = useMemo(() => {
    if (slot === "favoriteFranchise") {
      return franchises.map((f) => ({
        key: f.slug,
        title: f.name,
        coverUrl: f.coverUrl ?? null,
        subtitle: `${f.count} ${f.count === 1 ? "jogo" : "jogos"} no catálogo`,
        result: {
          franchise: { slug: f.slug, name: f.name, coverUrl: f.coverUrl },
        } satisfies FavoriteSelectionResult,
      }));
    }

    const byId = new Map<string, { id: string; title: string; coverUrl: string | null; subtitle?: string }>();
    for (const item of shelf) {
      byId.set(item.gameId, {
        id: item.gameId,
        title: item.title,
        coverUrl: item.coverUrl || null,
        subtitle: item.releaseYear > 0 ? `${item.releaseYear}` : "Na estante",
      });
    }
    for (const game of catalogGames) {
      if (!byId.has(game.id)) {
        byId.set(game.id, {
          id: game.id,
          title: game.title,
          coverUrl: game.coverUrl || null,
          subtitle: game.releaseYear > 0 ? `${game.releaseYear}` : undefined,
        });
      }
    }

    const q = normalizeText(debouncedQuery);
    const list = Array.from(byId.values());
    const filtered = q ? list.filter((g) => normalizeText(g.title).includes(q)) : list;

    return filtered.slice(0, 24).map((g) => ({
      key: g.id,
      title: g.title,
      coverUrl: g.coverUrl,
      subtitle: g.subtitle,
      result: { game: { id: g.id, title: g.title, coverUrl: g.coverUrl } } satisfies FavoriteSelectionResult,
    }));
  }, [slot, franchises, shelf, catalogGames, debouncedQuery]);

  const meta = SLOT_META[slot];

  const handleConfirm = async (result: FavoriteSelectionResult) => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSelect(slot, result);
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao salvar favorito."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[85vh] w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-sm bg-[#0B0F17] focus:outline-none">
          <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#06070A]/90 px-5 py-3.5">
            <div>
              <Dialog.Title className="text-base font-bold text-zinc-100">
                {meta.title}
              </Dialog.Title>
              <Dialog.Description className="sr-only">
                Busque e selecione o item para exibir na trinca de favoritos do perfil.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Fechar seletor"
                className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-white/[0.08] bg-[#0D1017] text-zinc-400 hover:border-white/20 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="space-y-3 p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={meta.placeholder}
                autoFocus
                className="w-full rounded-sm border border-white/[0.1] bg-[#06070A] py-2 pl-9 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#38BDF8]/60 focus:outline-none"
              />
            </div>

            {error && <p className="text-[11px] text-rose-400">{error}</p>}

            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {loading ? (
                <div className="flex items-center justify-center py-8 text-zinc-400">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              ) : items.length === 0 ? (
                <p className="py-6 text-center text-xs text-zinc-500">
                  {slot === "favoriteFranchise"
                    ? "Nenhuma franquia encontrada no catálogo local."
                    : "Nenhum jogo encontrado. Adicione jogos à estante primeiro."}
                </p>
              ) : (
                items.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    disabled={saving}
                    onClick={() => void handleConfirm(item.result)}
                    className="flex w-full items-center gap-3 rounded-sm border border-white/[0.06] bg-[#06070A]/75 p-2 text-left transition-colors hover:border-[#38BDF8]/50 hover:bg-[#38BDF8]/10"
                  >
                    {item.coverUrl ? (
                      <img src={item.coverUrl} alt={item.title} className="h-10 w-8 shrink-0 rounded-sm object-cover" />
                    ) : (
                      <div className="h-10 w-8 shrink-0 rounded-sm bg-zinc-900" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-zinc-100">{item.title}</p>
                      {item.subtitle && (
                        <p className="text-xs text-zinc-500">{item.subtitle}</p>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>

            {hasCurrentValue && (
              <div className="border-t border-white/[0.06] pt-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void handleConfirm(slot === "favoriteFranchise" ? { franchise: null } : { game: null })
                  }
                  className="inline-flex items-center gap-1.5 rounded-sm border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-[11px] text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Limpar seleção</span>
                </button>
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
