import { Fragment, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "react-router";
import { Pencil, ShieldHalf, Users, X } from "lucide-react";
import { useAuth } from "../../../app/AuthContext";
import { useMyRole } from "../../../shared/api/useMyRole";
import type { CatalogGameDto, ShelfEntryDto } from "../../../shared/api/types";
import { DlcList } from "../../../shared/dlc/DlcViews";
import { formatUnreleasedTag, SHELF_STATUS_LABELS } from "../../../shared/constants/shelfStatus";
import { hasRole } from "../../../shared/lib/roles";
import { PlatformIcon } from "../../../shared/ui/PlatformIcon";
import { canRemoveFromBacklog, useRemoveFromBacklog } from "../hooks/useRemoveFromBacklog";
import { isCooperative, type GameDossierAddPayload } from "../lib/dossierHelpers";
import { AddToShelfForm } from "./AddToShelfForm";
import { CorrectGameForm } from "./CorrectGameForm";
import { ModerateGameForm } from "./ModerateGameForm";
import { useGameDossierForm } from "./useGameDossierForm";

export interface GameDossierModalProps {
  game: CatalogGameDto | null;
  shelfEntry?: ShelfEntryDto;
  onClose: () => void;
  onAddToShelf: (payload: GameDossierAddPayload) => Promise<void>;
}

const LABEL_CLASS = "font-hud-mono text-[0.6875rem] uppercase leading-5 tracking-wider text-zinc-400";
const CHIP_CLASS = "hud-cut-sm inline-flex h-8 items-center bg-[#8B5CF6]/30 px-3 font-semibold text-white";

export function GameDossierModal(props: GameDossierModalProps) {
  return props.game ? <Dossier key={props.game.id} {...props} game={props.game} /> : null;
}

function Dossier({
  game,
  shelfEntry,
  onClose,
  onAddToShelf,
}: GameDossierModalProps & { game: CatalogGameDto }) {
  const { isAuthenticated, openAuthModal } = useAuth();
  const form = useGameDossierForm({ game, shelfEntry, onAddToShelf, onClose });
  const removeFromBacklog = useRemoveFromBacklog();
  const [removal, setRemoval] = useState<"idle" | "busy" | "failed">("idle");
  const [readAll, setReadAll] = useState(false);
  const role = useMyRole();
  const [mode, setMode] = useState<"view" | "correct" | "moderate">("view");
  const [draftBanner, setDraftBanner] = useState<string>();

  const remove = async (entry: ShelfEntryDto) => {
    setRemoval("busy");
    try {
      await removeFromBacklog(entry);
      setRemoval("idle");
    } catch {
      setRemoval("failed");
    }
  };

  const release = game.isUnreleased
    ? formatUnreleasedTag(game.releaseYear, game.firstReleaseDate)
    : game.releaseYear || null;
  const times = [
    ["História", form.mainStoryLabel],
    ["Explorar", form.explorerLabel],
    ["Platina", form.completionistLabel],
  ].filter(([, hours]) => hours);
  const banner = (mode === "correct" && draftBanner) || game.bannerUrl;

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80" />
        <Dialog.Content aria-describedby={undefined} className="janela-ficha fixed left-1/2 top-[max(3vh,calc(50%-19.5rem))] z-50 flex max-h-[94vh] w-[calc(100%-1.5rem)] max-w-4xl -translate-x-1/2 flex-col overflow-hidden rounded-xl border border-white/10 bg-[#111622] focus:outline-none">
          <div className="flex-1 overflow-y-auto">
            <div className={`relative flex flex-col justify-end border-b border-white/[0.08] px-5 pb-4 sm:px-6 ${banner ? "h-28 shrink-0 sm:h-[clamp(6.5rem,17vh,14rem)]" : "pt-5"}`}>
              {banner && (
                <>
                  <img src={banner} alt="" className="absolute inset-0 h-full w-full object-cover object-[center_25%]" />
                  <div className="absolute inset-0 bg-black/35" />
                </>
              )}
              <div className="relative pr-10 [text-shadow:0_1px_8px_rgb(0_0_0/0.9)]">
                <Dialog.Title className="text-2xl font-bold leading-tight text-white sm:text-3xl">{game.title}</Dialog.Title>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-slate-200">
                  <span className="sm:hidden">{[release, game.developer].filter(Boolean).join(" · ")}</span>
                  {hasRole(role, "Contributor") && game.igdbId > 0 && mode === "view" && (
                    <button type="button" onClick={() => setMode("correct")} className="inline-flex items-center gap-1 text-[#C4B5FD] sm:hidden">
                      <Pencil className="h-3.5 w-3.5" /> Corrigir
                    </button>
                  )}
                  {hasRole(role, "Admin") && game.igdbId > 0 && mode === "view" && (
                    <button type="button" onClick={() => setMode("moderate")} className="inline-flex items-center gap-1 text-[#FBBF24] sm:hidden">
                      <ShieldHalf className="h-3.5 w-3.5" /> Moderar
                    </button>
                  )}
                  {isCooperative(game) && (
                    <span className="inline-flex items-center gap-1 text-[#7DD3FC]">
                      <Users className="h-3.5 w-3.5" /> Campanha cooperativa
                    </span>
                  )}
                </p>
              </div>
              <Dialog.Close aria-label="Fechar detalhes do jogo" className="absolute right-3 top-3 rounded-lg bg-[#161C2B] p-2 text-zinc-300 hover:text-white">
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>

            {mode === "moderate" ? (
              <ModerateGameForm igdbId={game.igdbId} onBack={() => setMode("view")} />
            ) : mode === "correct" ? (
              <CorrectGameForm
                game={game}
                direct={role === "Owner"}
                onBannerPick={setDraftBanner}
                onBack={() => {
                  setDraftBanner(undefined);
                  setMode("view");
                }}
                onClose={onClose}
              />
            ) : (
            <div className="grid grid-cols-1 gap-x-6 gap-y-3 px-5 py-4 sm:grid-cols-[170px_1fr] sm:px-6">
              <div className="space-y-3 max-sm:hidden">
                <div className="aspect-[3/4] w-full overflow-hidden rounded-lg border border-white/10">
                  {game.coverUrl && <img src={game.coverUrl} alt="" className="h-full w-full object-cover" />}
                </div>
                <dl className="space-y-2">
                  {[
                    ["Lançamento", release],
                    ["Estúdio", game.developer],
                    ["Franquia", game.franchiseName],
                  ].map(([name, value]) =>
                    value ? (
                      <div key={name}>
                        <dt className={LABEL_CLASS}>{name}</dt>
                        <dd className="text-sm text-white">{value}</dd>
                      </div>
                    ) : null
                  )}
                </dl>
                {hasRole(role, "Contributor") && game.igdbId > 0 && (
                  <button type="button" onClick={() => setMode("correct")} className="font-hud-mono inline-flex items-center gap-1.5 text-xs text-[#C4B5FD] hover:text-white">
                    <Pencil className="h-3.5 w-3.5" /> Corrigir este jogo
                  </button>
                )}
                {hasRole(role, "Admin") && game.igdbId > 0 && (
                  <button type="button" onClick={() => setMode("moderate")} className="font-hud-mono flex items-center gap-1.5 text-xs text-[#FBBF24] hover:text-white">
                    <ShieldHalf className="h-3.5 w-3.5" /> Moderar este jogo
                  </button>
                )}
              </div>

              <div className="flex min-w-0 flex-col gap-3">
                <dl className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
                  {(
                    [
                      ["Gênero", game.genres],
                      ["Temas", game.themes],
                    ] as const
                  ).map(([name, values]) =>
                    values.length ? (
                      <Fragment key={name}>
                        <dt className={LABEL_CLASS}>{name}</dt>
                        <dd className="text-white">{values.join(", ")}</dd>
                      </Fragment>
                    ) : null
                  )}
                  <dt className={LABEL_CLASS}>Plataformas</dt>
                  <dd className="flex flex-wrap gap-x-4 gap-y-1 text-white">
                    {game.officialPlatforms.map((platform) => (
                      <span key={platform} className="inline-flex items-center gap-1.5">
                        <PlatformIcon platform={platform} className="h-4 w-4 shrink-0 text-zinc-300" />
                        {platform}
                      </span>
                    ))}
                  </dd>
                </dl>

                <div className="border-t border-white/[0.12] pt-3">
                  <p className={`${LABEL_CLASS} mb-1`}>Tempo para zerar</p>
                  {times.length ? (
                    <dl className="font-hud-mono flex flex-wrap gap-x-10 gap-y-2">
                      {times.map(([name, hours]) => (
                        <div key={name}>
                          <dd className="text-2xl font-medium text-white">~{hours}</dd>
                          <dt className="text-xs text-zinc-300">{name}</dt>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="text-sm text-zinc-300">Sem estimativa</p>
                  )}
                </div>

                {game.summary && (
                  <div>
                    <p className={`text-[0.8125rem] leading-relaxed text-zinc-300 ${readAll ? "" : "line-clamp-2 border-t border-white/[0.12] pt-3"}`}>
                      {game.summary}
                    </p>
                    {game.summary.length > 160 && (
                      <button type="button" onClick={() => setReadAll(!readAll)} className="pt-1 text-xs text-[#7DD3FC]">
                        {readAll ? "Ler menos" : "Ler mais"}
                      </button>
                    )}
                  </div>
                )}

                <DlcList igdbId={game.igdbId} run={shelfEntry?.runs?.at(-1)} />

                {form.hasExistingRegistration ? (
                  <div className="space-y-3 border-t border-white/[0.12] pt-3">
                    <div className="grid grid-cols-1 items-center gap-x-3 gap-y-2 sm:grid-cols-[6.5rem_minmax(0,1fr)]">
                      <span className={LABEL_CLASS}>Você</span>
                      <p className="font-hud-mono flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-300">
                        {shelfEntry && canRemoveFromBacklog(shelfEntry) ? (
                          <>
                            <button type="button" aria-pressed disabled={removal === "busy"} onClick={() => void remove(shelfEntry)} className={`${CHIP_CLASS} transition-[filter] hover:brightness-125 disabled:opacity-50`}>
                              {SHELF_STATUS_LABELS[shelfEntry.status]}
                            </button>
                            <span role="status" className="text-zinc-400">
                              {removal === "failed" ? "não foi possível tirar, tente de novo" : "clique de novo para tirar"}
                            </span>
                          </>
                        ) : (
                          <>
                            {shelfEntry && <span className={CHIP_CLASS}>{SHELF_STATUS_LABELS[shelfEntry.status]}</span>}
                            {shelfEntry?.platform && `no ${shelfEntry.playedPlatform ?? shelfEntry.platform}`}
                            <span className="text-zinc-400">já está na sua estante</span>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex justify-end">
                      <Link to={form.shelfLinkTo} onClick={onClose} className="botao-principal font-hud-mono px-5 py-2 text-xs font-semibold [--cor:#2dd4bf]">
                        Ir para estante
                      </Link>
                    </div>
                  </div>
                ) : !isAuthenticated ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.12] pt-3">
                    <p className="text-xs text-zinc-300">
                      Entre na sua conta para adicionar este jogo à sua estante.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          openAuthModal("login");
                        }}
                        className="botao-principal font-hud-mono px-4 py-2 text-xs font-semibold [--cor:#38BDF8]"
                      >
                        Entrar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          openAuthModal("register");
                        }}
                        className="hud-cut-sm border border-white/15 bg-white/[0.06] px-4 py-2 font-hud-mono text-xs font-semibold text-zinc-200 hover:bg-white/[0.12]"
                      >
                        Criar conta
                      </button>
                    </div>
                  </div>
                ) : (
                  <AddToShelfForm
                    releaseYear={game.releaseYear}
                    firstReleaseDate={game.firstReleaseDate}
                    isUnreleased={Boolean(game.isUnreleased)}
                    maxYear={form.maxYear}
                    quickPlatformOptions={form.quickPlatformOptions}
                    selectedPlatform={form.selectedPlatform}
                    onSelectPlatform={form.setSelectedPlatform}
                    selectedStatus={form.selectedStatus}
                    onSelectStatus={form.setSelectedStatus}
                    selectedCompletionYear={form.selectedCompletionYear}
                    onSelectCompletionYear={form.setSelectedCompletionYear}
                    selectedCompletionTier={form.selectedCompletionTier}
                    onSelectCompletionTier={form.setSelectedCompletionTier}
                    pauseCheckpoint={form.pauseCheckpoint}
                    onChangePauseCheckpoint={form.setPauseCheckpoint}
                    isSubmitting={form.isSubmitting}
                    isPlatformInvalid={form.isPlatformInvalid}
                    isYearValid={form.isYearValid}
                    submitError={form.submitError}
                    onSubmit={form.handleSubmit}
                  />
                )}
              </div>
            </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
