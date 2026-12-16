import { useState } from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
import {
  BookmarkCheck,
  Clock,
  Compass,
  Layers,
  Search,
  Users,
} from "lucide-react";
import type { FriendActivityDto } from "../../../shared/api/types";

export interface HomeEmptyOnboardingProps {
  friends: FriendActivityDto[];
  onOpenCommandPalette?: () => void;
}

const ONBOARDING_STEPS = [
  {
    code: "01 // FILA",
    title: "Monte seu backlog sem pressão",
    description:
      "Escolha campanhas com história fechada no catálogo oficial e organize em Quero Jogar.",
    previewLabel: "STATUS INICIAL",
    previewBadge: "QUERO JOGAR",
    previewText: "Todo título começa na fila aguardando sua primeira sessão.",
    accentText: "text-[#38BDF8]",
    accentBorder: "border-[#38BDF8]",
    accentPill: "border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#7DD3FC]",
    icon: Layers,
  },
  {
    code: "02 // SESSÃO",
    title: "Registre o tempo no relógio de 15m",
    description:
      "Sem cronômetro ao vivo te vigiando. Termine de jogar e registre a duração manual para promover o jogo para Jogando Agora.",
    previewLabel: "PROMOÇÃO AUTOMÁTICA",
    previewBadge: "JOGANDO AGORA • +1h 30m",
    previewText:
      "A primeira sessão promove sua campanha e alimenta seu ritmo semanal.",
    accentText: "text-[#10B981]",
    accentBorder: "border-[#10B981]",
    accentPill: "border-[#10B981]/40 bg-[#10B981]/15 text-[#6EE7B7]",
    icon: Clock,
  },
  {
    code: "03 // SAVE SLOT",
    title: "Salve checkpoints de até 140 caracteres",
    description:
      "Anote em uma frase curta onde parou na história para retomar dias depois sem se perder.",
    previewLabel: "EXEMPLO DE SAVE SLOT",
    previewBadge: "SLOT #01 • 52/140",
    previewText:
      "“Cheguei ao Ato II após vencer o guardião da ponte.”",
    accentText: "text-[#8B5CF6]",
    accentBorder: "border-[#8B5CF6]",
    accentPill: "border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-[#D8B4FE]",
    icon: BookmarkCheck,
  },
] as const;

export function HomeEmptyOnboarding({
  friends,
  onOpenCommandPalette,
}: HomeEmptyOnboardingProps) {
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const currentStep = ONBOARDING_STEPS[activeStepIdx] ?? ONBOARDING_STEPS[0];

  return (
    <section
      data-testid="community_invite_card"
      className="hud-panel hud-brackets relative overflow-hidden rounded-sm p-6 sm:p-8 space-y-6"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="space-y-2">
            <p className="font-hud-mono text-[11px] uppercase tracking-widest text-[#8B5CF6]">
              [ INÍCIO RÁPIDO // ZERO CAMPANHAS ]
            </p>
            <h2 className="font-pixel text-2xl sm:text-3xl font-bold text-zinc-100">
              Comece seu diário de campanhas no Spearow
            </h2>
            <p className="text-sm text-zinc-300 max-w-2xl leading-relaxed">
              Registre apenas jogos com história fechada, acompanhe seu tempo
              manual em passos de 15 minutos e salve checkpoints curtos para
              nunca perder o fio da campanha.
            </p>
          </div>

          {/* Interactive Stepper */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {ONBOARDING_STEPS.map((step, idx) => {
              const Icon = step.icon;
              const isSelected = idx === activeStepIdx;
              return (
                <button
                  key={step.code}
                  type="button"
                  onClick={() => setActiveStepIdx(idx)}
                  className={`rounded-sm border p-3 text-left transition-all ${
                    isSelected
                      ? `${step.accentBorder} bg-[#06070A] shadow-lg`
                      : "border-white/[0.08] bg-[#06070A]/60 hover:border-white/25"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-hud-mono text-[10px] font-semibold uppercase tracking-wider ${step.accentText}`}
                    >
                      {step.code}
                    </span>
                    <Icon className={`h-3.5 w-3.5 ${step.accentText}`} />
                  </div>
                  <p className="mt-1.5 text-xs font-medium text-zinc-200 leading-snug">
                    {step.title}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/catalogo"
              className="hud-cut-sm hud-shimmer inline-flex items-center gap-2 border border-[#38BDF8]/65 bg-[#38BDF8]/20 hover:bg-[#38BDF8]/30 px-5 py-2.5 text-sm font-semibold text-white hud-glow-cyan transition-colors"
            >
              <Compass className="h-4 w-4 text-[#38BDF8]" />
              <span>Cadastrar meu primeiro jogo</span>
            </Link>

            {onOpenCommandPalette && (
              <button
                type="button"
                onClick={onOpenCommandPalette}
                className="inline-flex items-center gap-2 rounded-sm border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 hover:bg-[#8B5CF6]/25 px-4 py-2.5 text-sm font-medium text-zinc-100 transition-colors"
              >
                <Search className="h-4 w-4 text-[#C4B5FD]" />
                <span>Busca rápida (Ctrl+K)</span>
              </button>
            )}

            <Link
              to="/perfil?aba=amigos"
              className="inline-flex items-center gap-2 rounded-sm border border-white/[0.1] bg-[#06070A] hover:border-white/25 px-5 py-2.5 text-sm font-medium text-zinc-200 transition-colors"
            >
              <Users className="h-4 w-4 text-[#8B5CF6]" />
              <span>Conhecer a comunidade</span>
            </Link>
          </div>
        </div>

        {/* Live Step Preview */}
        <div className="lg:col-span-5 rounded-sm border border-white/[0.1] bg-[#06070A]/85 p-5">
          <motion.div
            key={currentStep.code}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="space-y-3"
          >
              <div className="flex items-center justify-between gap-2">
                <span className="font-hud-mono text-[10px] uppercase tracking-widest text-zinc-500">
                  {currentStep.previewLabel}
                </span>
                <span
                  className={`font-hud-mono rounded-sm border px-2 py-0.5 text-[10px] font-semibold ${currentStep.accentPill}`}
                >
                  {currentStep.previewBadge}
                </span>
              </div>

              <h3 className="font-pixel text-xl font-bold text-white">
                {currentStep.title}
              </h3>

              <p className="text-xs leading-relaxed text-zinc-300">
                {currentStep.description}
              </p>

              <div
                className={`rounded-sm border border-white/[0.08] border-l-2 ${currentStep.accentBorder} bg-[#0D1017] p-3 text-xs text-zinc-200`}
              >
                {currentStep.previewText}
              </div>
          </motion.div>
        </div>
      </div>

      {friends.length > 0 && (
        <div className="space-y-3 border-t border-white/[0.08] pt-5">
          <p className="font-hud-mono text-[10px] uppercase tracking-widest text-zinc-400">
            [ NA COMUNIDADE AGORA ]
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {friends.slice(0, 3).map((f) => (
              <div
                key={f.id}
                className="rounded-sm border border-white/[0.08] bg-[#06070A]/80 p-3.5 transition-colors hover:border-[#38BDF8]/35"
              >
                <p className="text-sm font-semibold text-zinc-100">
                  {f.displayName}
                </p>
                <p className="text-xs text-[#38BDF8] mt-0.5 font-medium">
                  {f.currentGameTitle}
                </p>
                <p className="text-xs text-zinc-400 mt-1">
                  {f.lastActivityText}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
