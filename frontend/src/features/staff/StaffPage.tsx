import { useSearchParams } from "react-router";
import { hasRole, type UserRole } from "../../shared/lib/roles";
import { useDlcQueue, useSuggestions } from "./api";
import { ApprovalsTab } from "./components/ApprovalsTab";
import { DlcQueueTab } from "./components/DlcQueueTab";
import { HighlightTab } from "./components/HighlightTab";
import { OverviewTab } from "./components/OverviewTab";
import { PeopleTab } from "./components/PeopleTab";
import { RetiredTab } from "./components/RetiredTab";
import { TeamTab } from "./components/TeamTab";
import { WordsTab } from "./components/WordsTab";
import { ROLE_COLOR, ROLE_LABEL } from "./labels";
import { groupByGame } from "./lib/groupBy";

const TABS = [
  { id: "geral", label: "Visão geral", minimum: "Owner" },
  { id: "aprovacoes", label: "Aprovações", minimum: "Admin" },
  { id: "dlcs", label: "DLCs novas", minimum: "Admin" },
  { id: "retirados", label: "Retirados", minimum: "Admin" },
  { id: "equipe", label: "Equipe", minimum: "Owner" },
  { id: "pessoas", label: "Pessoas", minimum: "Moderator" },
  { id: "inicio", label: "Início", minimum: "Owner" },
  { id: "palavras", label: "Palavras", minimum: "Owner" },
] as const;

export function StaffPage({ role }: { role: UserRole }) {
  const [params, setParams] = useSearchParams();
  const tabs = TABS.filter((tab) => hasRole(role, tab.minimum));
  const current = tabs.find((tab) => tab.id === params.get("aba"))?.id ?? tabs[0]!.id;
  const pending = useSuggestions(false, hasRole(role, "Admin"));

  const dlcQueue = useDlcQueue(hasRole(role, "Admin"));

  return (
    <div className="mx-auto max-w-5xl space-y-8 pb-24">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold text-white">
          Painel <span className="font-hud-mono align-middle text-xs uppercase tracking-wider" style={{ color: ROLE_COLOR[role] }}>{ROLE_LABEL[role]}</span>
        </h1>
        <div role="tablist" className="linha-some flex flex-wrap gap-6">
          {tabs.map((tab) => (
            <button key={tab.id} type="button" role="tab" aria-selected={tab.id === current} onClick={() => setParams({ aba: tab.id })} className={`font-hud-mono border-b-2 pb-2 text-xs uppercase tracking-wider ${tab.id === current ? "border-[#8B5CF6] text-white" : "border-transparent text-zinc-400 hover:text-white"}`}>
              {tab.label}
              {tab.id === "aprovacoes" && pending.data && ` (${groupByGame(pending.data).length})`}
              {tab.id === "dlcs" && dlcQueue.data && ` (${dlcQueue.data.length})`}
            </button>
          ))}
        </div>
      </div>

      {current === "geral" && (
        <OverviewTab onOpen={(tab, filter) => setParams(filter ? { aba: tab, filtro: filter } : { aba: tab })} />
      )}
      {current === "aprovacoes" && <ApprovalsTab isOwner={role === "Owner"} />}
      {current === "dlcs" && <DlcQueueTab />}
      {current === "retirados" && <RetiredTab />}
      {current === "equipe" && <TeamTab />}
      {current === "pessoas" && <PeopleTab isOwner={role === "Owner"} />}
      {current === "inicio" && <HighlightTab />}
      {current === "palavras" && <WordsTab />}
    </div>
  );
}
