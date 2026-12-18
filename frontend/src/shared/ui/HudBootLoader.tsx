/**
 * Loader minimalista HUD exibido durante a verificação inicial do cookie spearow_refresh.
 */
export function HudBootLoader() {
  return (
    <div
      role="status"
      aria-label="Sincronizando sessão"
      data-testid="hud-boot-loader"
      className="min-h-screen bg-[#0B0F17] hud-grid-bg text-zinc-100 flex items-center justify-center px-4"
    >
      <div className="w-full max-w-xs rounded-xl border border-white/10 bg-[#111622] p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md border border-[#38BDF8]/40 bg-[#161C2B] text-sm font-bold text-[#38BDF8] hud-glow-cyan">
              SP
            </span>
            <span className="text-lg font-bold tracking-wide text-zinc-100">
              SPEAROW
            </span>
          </div>
          <span className="font-hud-mono text-[10px] uppercase tracking-widest text-[#38BDF8]">
            [ SYS // BOOT ]
          </span>
        </div>

        <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full border border-white/[0.08] bg-[#0B0F17]">
          <div className="hud-boot-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#38BDF8] via-[#8B5CF6] to-[#10B981]" />
        </div>

        <p className="font-hud-mono mt-3 text-[11px] uppercase tracking-widest text-zinc-400">
          VERIFICANDO SESSÃO...
        </p>
      </div>
    </div>
  );
}
