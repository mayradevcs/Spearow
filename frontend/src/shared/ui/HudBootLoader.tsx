/**
 * Loader minimalista HUD exibido durante a verificação inicial do cookie spearow_refresh.
 */
export function HudBootLoader() {
  return (
    <div
      role="status"
      aria-label="Sincronizando sessão"
      data-testid="hud-boot-loader"
      className="min-h-screen bg-[#06070A] hud-grid-bg text-zinc-100 flex items-center justify-center px-4"
    >
      <div className="hud-panel hud-brackets w-full max-w-xs rounded-xl p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="font-pixel flex h-8 w-8 items-center justify-center rounded-md border border-[#38BDF8]/40 bg-[#06070A] text-sm font-bold text-[#38BDF8] hud-glow-cyan">
              SP
            </span>
            <span className="font-pixel text-lg font-bold tracking-wide text-zinc-100">
              SPEAROW
            </span>
          </div>
          <span className="font-hud-mono text-[10px] uppercase tracking-widest text-[#38BDF8]">
            [ SYS // BOOT ]
          </span>
        </div>

        <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full border border-white/[0.08] bg-[#06070A]">
          <div className="hud-boot-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#38BDF8] via-[#8B5CF6] to-[#10B981]" />
        </div>

        <p className="font-hud-mono mt-3 text-[11px] uppercase tracking-widest text-zinc-400">
          VERIFICANDO SESSÃO...
        </p>
      </div>
    </div>
  );
}
