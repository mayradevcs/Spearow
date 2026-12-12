import { useEffect, useState } from "react";
import { Link } from "react-router";
import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertCircle,
  Building2,
  Calendar,
  Check,
  Clock,
  Gamepad2,
  Layers,
  X,
} from "lucide-react";
import type {
  CatalogGameDto,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../../shared/api/types";
import { formatTimeToBeat } from "../../../shared/lib/formatters";
import { SHELF_STATUS_LABELS } from "./CatalogGameCard";

export interface GameDossierModalProps {
  game: CatalogGameDto | null;
  shelfEntry?: ShelfEntryDto;
  onClose: () => void;
  onAddToShelf: (payload: {
    gameId: string;
    game: CatalogGameDto;
    platform: string;
    status: Exclude<ShelfStatusSlug, "finalizados">;
  }) => Promise<void>;
}

export function GameDossierModal({
  game,
  shelfEntry,
  onClose,
  onAddToShelf,
}: GameDossierModalProps) {
  const [selectedPlatform, setSelectedPlatform] = useState("PC");
  const [selectedStatus, setSelectedStatus] =
    useState<Exclude<ShelfStatusSlug, "finalizados">>("quero-jogar");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!game) return;
    const platforms =
      game.availableShelfPlatforms.length > 0
        ? game.availableShelfPlatforms
        : game.officialPlatforms.length > 0
          ? [...game.officialPlatforms, "Emulador"]
          : ["PC", "Emulador"];
    setSelectedPlatform(platforms[0] ?? "PC");
    setSelectedStatus("quero-jogar");
    setSubmitError(null);
    setIsSubmitting(false);
  }, [game]);

  if (!game) {
    return null;
  }

  const shelfTarget =
    shelfEntry?.status === "finalizados" ? "zerados" : shelfEntry?.status;

  const platformOptions =
    game.availableShelfPlatforms.length > 0
      ? game.availableShelfPlatforms
      : game.officialPlatforms.length > 0
        ? [...game.officialPlatforms, "Emulador"]
        : ["PC", "Emulador"];

  const hastilyLabel = formatTimeToBeat(game.timeToBeatHastilyMinutes);
  const normallyLabel = formatTimeToBeat(game.timeToBeatNormallyMinutes);
  const completelyLabel = formatTimeToBeat(game.timeToBeatCompletelyMinutes);
  const hasAnyTimeToBeat = Boolean(
    hastilyLabel || normallyLabel || completelyLabel
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      await onAddToShelf({
        gameId: game.id,
        game,
        platform: selectedPlatform,
        status: selectedStatus,
      });
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Não foi possível adicionar o jogo à estante."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog.Root
      open={Boolean(game)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm" />
        <Dialog.Content className="hud-panel hud-brackets fixed left-1/2 top-1/2 z-50 w-[calc(100%-1.5rem)] max-w-3xl max-h-[90vh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-sm shadow-2xl focus:outline-none">
          {/* Ambient Cover Glow atrás do header */}
          <div className="relative overflow-hidden border-b border-white/[0.08] p-5 sm:p-6">
            {game.coverUrl && (
              <img
                src={game.coverUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 left-0 h-72 w-full scale-125 object-cover blur-3xl opacity-20"
              />
            )}

            <div className="relative flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-hud-mono text-[10px] font-semibold uppercase tracking-widest text-[#38BDF8]">
                  [ DOSSIÊ DA CAMPANHA // IGDB ]
                </p>
                <Dialog.Title className="font-pixel mt-1 text-2xl sm:text-3xl font-bold text-zinc-100 leading-tight">
                  {game.title}
                </Dialog.Title>
                <Dialog.Description className="sr-only">
                  Detalhes da campanha, plataformas de lançamento, duração média
                  para zerar e opções para adicionar à sua estante.
                </Dialog.Description>

                <div className="font-hud-mono mt-2 flex flex-wrap items-center gap-3 text-xs text-zinc-300">
                  {game.releaseYear > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#38BDF8]" />
                      <span>{game.releaseYear}</span>
                    </span>
                  )}
                  {game.developer && (
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 text-[#8B5CF6]" />
                      <span>{game.developer}</span>
                    </span>
                  )}
                </div>
              </div>

              <Dialog.Close
                aria-label="Fechar detalhes do jogo"
                className="shrink-0 rounded-sm border border-white/[0.1] bg-[#06070A]/90 p-1.5 text-zinc-400 hover:border-[#38BDF8]/50 hover:text-zinc-100 transition-colors"
              >
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>
          </div>

          {/* Corpo: Poster à esquerda + Metadados e Ação à direita */}
          <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6">
            {/* Poster vertical */}
            <div className="space-y-3">
              <div className="aspect-[3/4] w-44 md:w-full mx-auto overflow-hidden rounded-sm border border-white/10 bg-[#06070A] shadow-lg">
                {game.coverUrl ? (
                  <img
                    src={game.coverUrl}
                    alt={game.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="font-pixel flex h-full w-full items-center justify-center text-sm text-zinc-500">
                    SEM CAPA
                  </div>
                )}
              </div>

              {shelfEntry && (
                <div className="rounded-sm border border-[#8B5CF6]/45 bg-[#8B5CF6]/10 px-3 py-2 text-center">
                  <p className="font-hud-mono text-[10px] uppercase tracking-wider text-[#C084FC]">
                    Na sua estante
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-white">
                    {SHELF_STATUS_LABELS[shelfEntry.status]} •{" "}
                    {shelfEntry.platform}
                  </p>
                </div>
              )}
            </div>

            {/* Informações completas + formulário de estante */}
            <div className="space-y-5 min-w-0">
              {/* Gêneros */}
              <div className="space-y-1.5">
                <p className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  <Layers className="h-3 w-3 text-[#38BDF8]" />
                  <span>Gêneros</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {game.genres.length > 0 ? (
                    game.genres.map((genre) => (
                      <span
                        key={genre}
                        className="font-hud-mono rounded-sm border-l-2 border-[#38BDF8] bg-[#38BDF8]/10 px-2.5 py-1 text-xs font-medium text-zinc-100"
                      >
                        {genre}
                      </span>
                    ))
                  ) : (
                    <span className="font-hud-mono text-xs text-zinc-500">
                      Gênero não informado na IGDB
                    </span>
                  )}
                </div>
              </div>

              {/* Barra inline de Tempo Médio para Zerar */}
              <div className="space-y-1.5">
                <p className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  <Clock className="h-3 w-3 text-[#10B981]" />
                  <span>Tempo médio para zerar (IGDB)</span>
                </p>

                {hasAnyTimeToBeat ? (
                  <div className="font-hud-mono flex flex-wrap items-center divide-x divide-white/[0.08] rounded-sm border border-white/[0.08] bg-[#06070A]">
                    <div className="flex-1 min-w-[100px] px-3 py-2">
                      <span className="block text-[10px] uppercase text-zinc-500">
                        História
                      </span>
                      <span className="text-sm font-semibold text-zinc-200">
                        {hastilyLabel ?? "—"}
                      </span>
                    </div>
                    <div className="flex-1 min-w-[100px] px-3 py-2">
                      <span className="block text-[10px] uppercase text-zinc-500">
                        Média Normal
                      </span>
                      <span className="text-sm font-semibold text-[#10B981]">
                        {normallyLabel ?? hastilyLabel ?? "—"}
                      </span>
                    </div>
                    <div className="flex-1 min-w-[100px] px-3 py-2">
                      <span className="block text-[10px] uppercase text-zinc-500">
                        Complecionista
                      </span>
                      <span className="text-sm font-semibold text-[#C084FC]">
                        {completelyLabel ?? "—"}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="font-hud-mono rounded-sm border border-white/[0.06] bg-[#06070A] px-3 py-2 text-xs text-zinc-500">
                    Ainda sem estimativa média de conclusão registrada na IGDB.
                  </p>
                )}
              </div>

              {/* Plataformas de lançamento */}
              <div className="space-y-1.5">
                <p className="font-hud-mono inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  <Gamepad2 className="h-3 w-3 text-[#38BDF8]" />
                  <span>Plataformas em que foi lançado</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {game.officialPlatforms.length > 0 ? (
                    game.officialPlatforms.map((platform) => {
                      const isPicked = !shelfEntry && selectedPlatform === platform;
                      return (
                        <button
                          key={platform}
                          type="button"
                          onClick={() => {
                            if (!shelfEntry) setSelectedPlatform(platform);
                          }}
                          className={`font-hud-mono rounded-sm border px-2 py-1 text-[11px] transition-colors ${
                            isPicked
                              ? "border-[#38BDF8]/70 bg-[#38BDF8]/20 text-white"
                              : "border-white/[0.08] bg-[#06070A] text-zinc-300 hover:border-[#38BDF8]/40"
                          }`}
                        >
                          {platform}
                        </button>
                      );
                    })
                  ) : (
                    <span className="font-hud-mono text-xs text-zinc-500">
                      Plataformas não especificadas pela IGDB
                    </span>
                  )}
                </div>
              </div>

              {/* Sinopse */}
              {game.summary && (
                <div className="space-y-1">
                  <p className="font-hud-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Sobre a campanha
                  </p>
                  <p className="text-xs leading-relaxed text-zinc-300 line-clamp-4">
                    {game.summary}
                  </p>
                </div>
              )}

              {/* Formulário de Adição à Estante */}
              {shelfEntry ? (
                <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#10B981]">
                    <Check className="h-4 w-4" />
                    <span>Campanha já sincronizada na sua estante</span>
                  </span>
                  <Link
                    to={`/estante/${shelfTarget}`}
                    onClick={onClose}
                    className="hud-cut-sm inline-flex items-center justify-center border border-[#8B5CF6]/50 bg-[#8B5CF6]/20 px-4 py-2 text-xs font-semibold text-white hover:bg-[#8B5CF6]/30 transition-colors"
                  >
                    Ir para estante
                  </Link>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  className="pt-4 border-t border-white/[0.08] space-y-3"
                >
                  {submitError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-sm border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
                    >
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1 block">
                      <span className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400">
                        Onde vai jogar
                      </span>
                      <select
                        aria-label="Plataforma"
                        value={selectedPlatform}
                        onChange={(e) => setSelectedPlatform(e.target.value)}
                        className="w-full rounded-sm bg-[#06070A] border border-white/[0.12] px-3 py-2 text-xs text-zinc-100 focus:border-[#38BDF8] focus:outline-none"
                      >
                        {platformOptions.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1 block">
                      <span className="font-hud-mono block text-[10px] uppercase tracking-wider text-zinc-400">
                        Status inicial
                      </span>
                      <select
                        aria-label="Status inicial"
                        value={selectedStatus}
                        onChange={(e) =>
                          setSelectedStatus(
                            e.target.value as Exclude<
                              ShelfStatusSlug,
                              "finalizados"
                            >
                          )
                        }
                        className="w-full rounded-sm bg-[#06070A] border border-white/[0.12] px-3 py-2 text-xs text-zinc-100 focus:border-[#38BDF8] focus:outline-none"
                      >
                        <option value="quero-jogar">Quero Jogar</option>
                        <option value="jogando-agora">Jogando Agora</option>
                        <option value="abandonados">Abandonados</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={onClose}
                      className="rounded-sm border border-white/[0.1] bg-[#06070A] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:text-white transition-colors"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="hud-cut-sm border border-[#10B981]/60 bg-[#10B981]/20 hover:bg-[#10B981]/30 px-5 py-2 text-xs font-semibold text-[#10B981] transition-colors disabled:opacity-50"
                    >
                      {isSubmitting ? "Salvando..." : "Confirmar"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
