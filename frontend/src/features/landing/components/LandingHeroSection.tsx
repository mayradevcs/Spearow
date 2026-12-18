import { motion } from "motion/react";
import { ArrowRight, UserPlus } from "lucide-react";
import heroTrophyImg from "../../../assets/hero-trophy.webp";
import spearowEmblem from "../../../assets/spearow-emblem.webp";
import { TypewriterBrand } from "./TypewriterBrand";

export interface LandingHeroSectionProps {
  onOpenRegister: () => void;
  onOpenLogin: () => void;
}

export function LandingHeroSection({
  onOpenRegister,
  onOpenLogin,
}: LandingHeroSectionProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      className="relative flex min-h-[calc(100vh-7.5rem)] items-center border-b border-white/[0.08] py-6 sm:py-10 lg:py-12"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-1/4 h-96 w-96 rounded-full bg-[#38BDF8]/10 blur-[120px]"
      />
      <div className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_460px] xl:grid-cols-[minmax(0,1.2fr)_560px]">
        <div className="relative z-10">
          <div className="inline-flex items-center gap-4 sm:gap-6">
            <img
              src={spearowEmblem}
              alt="Emblema Spearow"
              className="h-24 w-24 sm:h-28 sm:w-28 lg:h-32 lg:w-32 shrink-0 object-contain drop-shadow-[0_0_24px_rgba(139,92,246,0.45)] select-none"
            />

            <TypewriterBrand />
          </div>

          <h1 className="mt-5 max-w-4xl text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-bold leading-[1.06] tracking-tight text-zinc-100">
            SEU DIÁRIO DE CAMPANHAS.{" "}
            <span className="bg-gradient-to-r from-[#38BDF8] via-[#8B5CF6] to-[#10B981] bg-clip-text text-transparent">
              SEM NOTAS. SEM PRESSÃO.
            </span>
          </h1>

          <p className="mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-zinc-300">
            Organize{" "}
            <span className="text-zinc-100 font-medium">Quero Jogar</span>,{" "}
            <span className="text-[#10B981] font-medium">Jogando Agora</span> e{" "}
            <span className="text-zinc-100 font-medium">Zerados</span>, registre
            o tempo no relógio visual com snap de 15 minutos e salve exatamente
            onde parou em até 140 caracteres.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={onOpenRegister}
              className="inline-flex items-center gap-2 rounded-xl border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-6 py-3.5 text-sm sm:text-base font-semibold text-white transition-colors hover:bg-[#38BDF8]/30 hud-glow-cyan"
            >
              <UserPlus className="h-4 w-4 text-[#38BDF8]" />
              <span>Cadastre-se já</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={onOpenLogin}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#111622] px-6 py-3.5 text-sm sm:text-base font-semibold text-zinc-200 transition-colors hover:border-[#8B5CF6]/50 hover:text-white"
            >
              <span>Já tenho conta</span>
              <ArrowRight className="h-4 w-4 text-[#8B5CF6]" />
            </motion.button>
          </div>

          <div className="font-hud-mono mt-8 flex flex-wrap gap-2.5 border-t border-white/[0.08] pt-6 text-xs text-zinc-400">
            <span className="rounded-md border border-white/10 bg-[#111622] px-3 py-1.5">
              [ 0 ESTRELAS ]
            </span>
            <span className="rounded-md border border-white/10 bg-[#111622] px-3 py-1.5">
              [ SNAP 15 MIN ]
            </span>
            <span className="rounded-md border border-white/10 bg-[#111622] px-3 py-1.5">
              [ SAVE SLOT 140c ]
            </span>
            <span className="rounded-md border border-white/10 bg-[#111622] px-3 py-1.5">
              [ QUERO JOGAR → JOGANDO ]
            </span>
          </div>
        </div>

        <div className="relative mx-auto flex w-full max-w-[340px] items-center justify-center sm:max-w-[440px] lg:max-w-none">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-4 rounded-full bg-gradient-to-tr from-[#8B5CF6]/25 via-[#38BDF8]/15 to-[#10B981]/15 blur-3xl"
          />
          <motion.img
            src={heroTrophyImg}
            alt="Troféu estilizado de campanhas zeradas no Spearow"
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            whileHover={{ scale: 1.03 }}
            className="relative z-10 aspect-square w-full object-contain mix-blend-lighten brightness-105 contrast-125 [mask-image:radial-gradient(closest-side,black_58%,transparent_96%)] select-none"
          />
        </div>
      </div>
    </motion.section>
  );
}
