import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { BookOpen, Clock, Gamepad2 } from "lucide-react";
import type {
  AnalyticsDto,
  ShelfEntryDto,
  ShelfStatusSlug,
} from "../../shared/api/types";
import { formatDurationCompact } from "../../shared/lib/formatters";
import { useAuth } from "../../app/AuthContext";
import { LogSessionModal } from "../sessions";
import { fetchMyShelf } from "./api/shelfApi";
import { ShelfCampaignCard } from "./components/ShelfCampaignCard";

export interface ShelfPageProps {
  shelf?: ShelfEntryDto[];
  analytics?: AnalyticsDto;
  onCompleteGame?: (
    entryId: string,
    payload: {
      completedMainStory: boolean;
      completed100Percent: boolean;
      completionYear: number | null;
    }
  ) => Promise<void>;
}

type ShelfTabKey = "jogando-agora" | "quero-jogar" | "zerados";

const SHELF_TABS: {
  key: ShelfTabKey;
  slug: string;
  label: string;
  matchStatus: ShelfStatusSlug;
}[] = [
  {
    key: "jogando-agora",
    slug: "jogando-agora",
    label: "Jogando Agora",
    matchStatus: "jogando-agora",
  },
  {
    key: "quero-jogar",
    slug: "quero-jogar",
    label: "Quero Jogar",
    matchStatus: "quero-jogar",
  },
  {
    key: "zerados",
    slug: "zerados",
    label: "Zerados",
    matchStatus: "finalizados",
  },
];

function resolveActiveTab(statusSlug?: string): ShelfTabKey {
  if (statusSlug === "quero-jogar") return "quero-jogar";
  if (statusSlug === "zerados" || statusSlug === "finalizados") return "zerados";
  return "jogando-agora";
}

export function ShelfPage({
  shelf: shelfProp,
  onCompleteGame,
}: ShelfPageProps) {
  const { statusSlug } = useParams<{ statusSlug?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { apiClient, isAuthenticated, openAuthModal } = useAuth();

  const [sessionModalEntry, setSessionModalEntry] =
    useState<ShelfEntryDto | null>(null);

  const shelfQuery = useQuery({
    queryKey: ["shelf"],
    queryFn: () => fetchMyShelf(apiClient),
    enabled: isAuthenticated,
  });

  const effectiveShelf = useMemo(() => {
    if (isAuthenticated) {
      return shelfQuery.data ?? shelfProp ?? [];
    }
    return shelfProp ?? [];
  }, [isAuthenticated, shelfQuery.data, shelfProp]);

  const activeTab = resolveActiveTab(statusSlug);
  const currentTabConfig =
    SHELF_TABS.find((t) => t.key === activeTab) ?? SHELF_TABS[0];

  const entries = useMemo(
    () =>
      effectiveShelf.filter((e) => e.status === currentTabConfig.matchStatus),
    [effectiveShelf, currentTabConfig.matchStatus]
  );

  const heroCoverUrl =
    entries[0]?.coverUrl ??
    effectiveShelf.find((e) => Boolean(e.coverUrl))?.coverUrl ??
    null;

  const totalMinutesInTab = entries.reduce((sum, e) => sum + e.totalMinutes, 0);

  const handleCompleteCampaign = async (entry: ShelfEntryDto) => {
    if (!isAuthenticated) {
      openAuthModal("login");
      return;
    }

    const payload = {
      completedMainStory: true,
      completed100Percent: false,
      completionYear: new Date().getFullYear(),
    };

    if (onCompleteGame) {
      await onCompleteGame(entry.id, payload);
    } else {
      await apiClient.post(`/api/shelf/${entry.id}/complete`, payload);
      await queryClient.invalidateQueries({ queryKey: ["shelf"] });
      await queryClient.invalidateQueries({ queryKey: ["analytics"] });
    }

    navigate("/estante/zerados");
  };

  return (
    <div className="space-y-6">
      {/* Header da Estante com Ambient Cover Glow */}
      <section className="hud-panel hud-brackets relative overflow-hidden rounded-2xl p-6">
        {heroCoverUrl && (
          <img
            src={heroCoverUrl}
            alt=""
            aria-hidden="true"
            data-testid="shelf-ambient-glow"
            className="pointer-events-none absolute -top-12 left-0 h-56 w-full scale-125 object-cover blur-3xl opacity-20"
          />
        )}

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-hud-mono text-[11px] font-semibold uppercase tracking-widest text-[#38BDF8]">
              [ DIÁRIO DE CAMPANHAS // ESTANTE ]
            </p>
            <h1 className="font-pixel mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100">
              Minha Estante
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Acompanhe suas campanhas pelo tempo jogado e pelo último
              checkpoint salvo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="font-hud-mono inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#06070A]/85 px-3 py-2 text-zinc-300 tabular-nums">
              <Gamepad2 className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>
                {entries.length}{" "}
                {entries.length === 1 ? "campanha" : "campanhas"}
              </span>
            </div>
            <div className="font-hud-mono inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#06070A]/85 px-3 py-2 text-zinc-300 tabular-nums">
              <Clock className="h-3.5 w-3.5 text-[#8B5CF6]" />
              <span>
                {totalMinutesInTab > 0
                  ? formatDurationCompact(totalMinutesInTab)
                  : "0m"}{" "}
                nesta aba
              </span>
            </div>
          </div>
        </div>

        {/* Abas com transição suave via motion layoutId */}
        <nav
          aria-label="Abas da estante"
          className="relative mt-6 inline-flex flex-wrap gap-1 rounded-xl border border-white/[0.08] bg-[#06070A]/90 p-1"
        >
          {SHELF_TABS.map((tab) => {
            const count = effectiveShelf.filter(
              (e) => e.status === tab.matchStatus
            ).length;
            const isActive = tab.key === activeTab;
            const isPlayingTab = tab.key === "jogando-agora";

            return (
              <Link
                key={tab.key}
                to={`/estante/${tab.slug}`}
                aria-current={isActive ? "page" : undefined}
                className={`relative rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  isActive
                    ? isPlayingTab
                      ? "text-[#10B981]"
                      : "text-white"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="shelf-active-tab"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className={`absolute inset-0 rounded-lg border shadow-sm ${
                      isPlayingTab
                        ? "border-[#10B981]/50 bg-[#10B981]/15"
                        : "border-[#38BDF8]/40 bg-[#38BDF8]/15"
                    }`}
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-2">
                  <span>{tab.label}</span>
                  <span className="font-hud-mono rounded-md bg-white/[0.07] px-1.5 py-0.5 text-[11px] tabular-nums text-zinc-200">
                    {count}
                  </span>
                </span>
              </Link>
            );
          })}
        </nav>
      </section>

      {/* Grid de Cards */}
      {entries.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.1] bg-[#0D1017]/60 px-6 py-12 text-center">
          <BookOpen className="h-8 w-8 text-zinc-500" />
          <h2 className="mt-3 text-sm font-semibold text-zinc-200">
            Nenhuma campanha em {currentTabConfig.label}
          </h2>
          <p className="mt-1 max-w-sm text-xs text-zinc-400">
            Adicione jogos pelo catálogo ou registre uma nova sessão para
            atualizar sua estante.
          </p>
          <Link
            to="/catalogo"
            className="mt-4 rounded-xl border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#38BDF8]/30"
          >
            Explorar catálogo
          </Link>
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {entries.map((entry) => (
            <ShelfCampaignCard
              key={entry.id}
              entry={entry}
              onOpenLogSession={(selected) => setSessionModalEntry(selected)}
              onCompleteGame={
                entry.status === "jogando-agora"
                  ? handleCompleteCampaign
                  : undefined
              }
            />
          ))}
        </section>
      )}

      {/* Modal de Registro Manual de Sessão */}
      <LogSessionModal
        entry={sessionModalEntry}
        open={sessionModalEntry !== null}
        onOpenChange={(open) => {
          if (!open) setSessionModalEntry(null);
        }}
        onLogged={(wasPromotedToPlaying) => {
          if (wasPromotedToPlaying && activeTab === "quero-jogar") {
            navigate("/estante/jogando-agora");
          }
        }}
      />
    </div>
  );
}
