import { AlertCircle, Loader2, Sparkles } from "lucide-react";
import { OnboardingSetupStep } from "./components/OnboardingSetupStep";
import { OnboardingShelfSeedStep } from "./components/OnboardingShelfSeedStep";
import { useOnboardingFlow } from "./hooks/useOnboardingFlow";

export interface OnboardingPageProps {
  initialStep?: 1 | 2;
}

export function OnboardingPage({ initialStep = 1 }: OnboardingPageProps = {}) {
  const flow = useOnboardingFlow(initialStep);

  return (
    <div className="relative mx-auto w-full max-w-5xl px-3 py-5 sm:px-6 sm:py-10">
      <div
        aria-hidden="true"
        className="profile-top-grid pointer-events-none fixed inset-x-0 top-20 bottom-0 z-0"
        style={{ maskImage: "none", WebkitMaskImage: "none" }}
      />

      <section className="hud-panel hud-brackets relative z-10 overflow-hidden rounded-2xl shadow-2xl">
        <div className="relative z-10 p-5 sm:p-8">
          <header className="space-y-5 border-b border-white/[0.08] pb-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 space-y-1.5">
                <span className="font-hud-mono inline-flex items-center gap-1.5 rounded-md border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2.5 py-0.5 text-[0.625rem] font-semibold uppercase tracking-widest text-[#7DD3FC]">
                  <Sparkles className="h-3 w-3" />
                  Spearow · Setup do Jogador
                </span>
                <h1 className="font-pixel text-2xl font-bold tracking-tight text-zinc-100 sm:text-3xl">
                  Configuração inicial
                </h1>
                <p className="text-xs text-zinc-400">
                  {flow.step === 1
                    ? "Passo 1 de 2 · Identidade e seu setup"
                    : "Passo 2 de 2 · Semente da estante"}
                </p>
              </div>

              <button
                type="button"
                disabled={flow.isBusy}
                onClick={() => void flow.handleSkip()}
                className="font-hud-mono inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0B0F17]/90 px-3.5 py-2 text-xs font-medium text-zinc-400 transition-colors hover:border-white/25 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {flow.submittingAction === "skip" && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>Pular por enquanto</span>
              </button>
            </div>

            <div
              className="grid grid-cols-2 gap-3"
              aria-label="Progresso da configuração inicial"
            >
              <button
                type="button"
                disabled={flow.isBusy}
                onClick={() => flow.goToStep(1)}
                className={`group flex flex-col gap-1.5 rounded-xl border p-3 text-left transition-all ${
                  flow.step === 1
                    ? "border-[#8B5CF6]/55 bg-[#8B5CF6]/10"
                    : "border-white/[0.08] bg-[#0B0F17]/60 hover:border-white/20"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-hud-mono text-[0.625rem] font-semibold uppercase tracking-wider text-zinc-300">
                    01 · Identidade & Setup
                  </span>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      flow.step === 1 ? "bg-[#8B5CF6]" : "bg-[#10B981]"
                    }`}
                  />
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-full rounded-full bg-[#8B5CF6]" />
                </div>
              </button>

              <button
                type="button"
                disabled={flow.isBusy}
                onClick={() => flow.goToStep(2)}
                className={`group flex flex-col gap-1.5 rounded-xl border p-3 text-left transition-all ${
                  flow.step === 2
                    ? "border-[#38BDF8]/55 bg-[#38BDF8]/10"
                    : "border-white/[0.08] bg-[#0B0F17]/60 hover:border-white/20"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-hud-mono text-[0.625rem] font-semibold uppercase tracking-wider text-zinc-300">
                    02 · Semente da Estante
                  </span>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      flow.step === 2 ? "bg-[#38BDF8]" : "bg-zinc-600"
                    }`}
                  />
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      flow.step === 2
                        ? "w-full bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8]"
                        : "w-0 bg-[#38BDF8]"
                    }`}
                  />
                </div>
              </button>
            </div>
          </header>

          {flow.errorMessage && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-3 text-sm text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{flow.errorMessage}</span>
            </div>
          )}

          {flow.step === 1 ? (
            <OnboardingSetupStep
              username={flow.username}
              avatarUrl={flow.avatarUrl}
              displayName={flow.displayName}
              ownedPlatforms={flow.ownedPlatforms}
              favoritePlatform={flow.favoritePlatform}
              bio={flow.bio}
              isBusy={flow.isBusy}
              onChangeDisplayName={flow.setDisplayName}
              onToggleOwnedPlatform={flow.toggleOwnedPlatform}
              onToggleFavoritePlatform={flow.toggleFavoritePlatform}
              onChangeBio={flow.setBio}
              onContinue={() => flow.goToStep(2)}
            />
          ) : (
            <OnboardingShelfSeedStep
              favoriteGame={flow.favoriteGame}
              favoriteFranchise={flow.favoriteFranchise}
              guiltyPleasureGame={flow.guiltyPleasureGame}
              playingNowGame={flow.playingNowGame}
              wantToPlayGames={flow.wantToPlayGames}
              isBusy={flow.isBusy}
              isCompleting={flow.submittingAction === "complete"}
              onSelectFavoriteGame={flow.setFavoriteGame}
              onSelectFavoriteFranchise={flow.setFavoriteFranchise}
              onSelectGuiltyPleasureGame={flow.setGuiltyPleasureGame}
              onSelectPlayingNowGame={flow.setPlayingNowGame}
              onToggleWantToPlayGame={flow.toggleWantToPlayGame}
              onRemoveWantToPlayGame={flow.removeWantToPlayGame}
              onBack={() => flow.goToStep(1)}
              onComplete={() => void flow.handleComplete()}
            />
          )}
        </div>
      </section>
    </div>
  );
}
