import { motion } from "motion/react";
import { BookmarkCheck, Clock, Layers } from "lucide-react";

const PILLARS = [
  {
    code: "01 // ESTANTE",
    title: "Quero Jogar, Jogando Agora e Zerados",
    description:
      "Todo jogo entra na fila sem pressão. A promoção para Jogando Agora acontece apenas quando você registra sua primeira sessão.",
    accent: "text-[#10B981]",
    barClass: "bg-[#10B981]",
    borderHoverClass: "hover:border-[#10B981]/45",
    badgeClass: "border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]",
    glowClass: "from-[#10B981]/15 via-transparent to-transparent",
    statusTag: "FILA → JOGANDO → ZERADO",
    icon: Layers,
  },
  {
    code: "02 // RELÓGIO RADIAL",
    title: "Registro manual com snap de 15m",
    description:
      "Zero cronômetro ao vivo te vigiando. Termine sua jogatina e gire o seletor radial para registrar exatamente quanto tempo jogou.",
    accent: "text-[#38BDF8]",
    barClass: "bg-[#38BDF8]",
    borderHoverClass: "hover:border-[#38BDF8]/45",
    badgeClass: "border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#38BDF8]",
    glowClass: "from-[#38BDF8]/15 via-transparent to-transparent",
    statusTag: "15M • 30M • 45M • 1H+",
    icon: Clock,
  },
  {
    code: "03 // SAVE SLOT",
    title: "Checkpoints de 140 caracteres",
    description:
      "Anote em uma frase onde parou na história para retomar semanas depois sem perder o fio da campanha.",
    accent: "text-[#8B5CF6]",
    barClass: "bg-[#8B5CF6]",
    borderHoverClass: "hover:border-[#8B5CF6]/45",
    badgeClass: "border-[#8B5CF6]/30 bg-[#8B5CF6]/10 text-[#8B5CF6]",
    glowClass: "from-[#8B5CF6]/15 via-transparent to-transparent",
    statusTag: "MEMÓRIA // MAX 140 CHARS",
    icon: BookmarkCheck,
  },
];

export function LandingPillarsSection() {
  return (
    <section
      id="pilares"
      className="scroll-mt-24 grid grid-cols-1 gap-4 md:grid-cols-3"
    >
      {PILLARS.map((pillar, index) => {
        const Icon = pillar.icon;
        return (
          <motion.article
            key={pillar.code}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{
              duration: 0.35,
              delay: index * 0.1,
              ease: "easeOut",
            }}
            whileHover={{ y: -6, scale: 1.015 }}
            className={`group relative overflow-hidden rounded-xl border border-white/10 bg-[#111622] p-5 flex flex-col justify-between space-y-4 transition-colors duration-300 ${pillar.borderHoverClass}`}
          >
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${pillar.glowClass} opacity-0 transition-opacity duration-300 group-hover:opacity-100`}
            />
            <div
              aria-hidden="true"
              className={`absolute top-0 left-0 h-[2px] w-12 ${pillar.barClass} transition-all duration-300 group-hover:w-full`}
            />

            <div className="relative z-10 space-y-2.5">
              <div className="flex items-center justify-between">
                <span
                  className={`font-hud-mono text-[11px] font-semibold uppercase tracking-widest ${pillar.accent}`}
                >
                  {pillar.code}
                </span>
                <span
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${pillar.badgeClass} transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3`}
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <h2 className="text-lg font-bold text-zinc-100">
                {pillar.title}
              </h2>
              <p className="text-xs leading-relaxed text-zinc-400">
                {pillar.description}
              </p>
            </div>

            <div className="relative z-10 flex items-center justify-between border-t border-white/[0.06] pt-3">
              <span className="font-hud-mono text-[10px] uppercase tracking-wider text-zinc-400 group-hover:text-zinc-200 transition-colors">
                {pillar.statusTag}
              </span>
              <span className="relative flex h-2 w-2">
                <span
                  className={`absolute inline-flex h-full w-full animate-ping rounded-full ${pillar.barClass} opacity-60`}
                />
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${pillar.barClass}`}
                />
              </span>
            </div>
          </motion.article>
        );
      })}
    </section>
  );
}
