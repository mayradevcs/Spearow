import { useState, type CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import { formatAccountDateTimePtBr } from "../../../shared/lib/formatters";
import { useDecideSuggestions, useSuggestions, type SuggestionDto, type SuggestionField } from "../api";
import { groupBy, groupByGame } from "../lib/groupBy";

const COVER = "aspect-[3/4] w-24 shrink-0 self-start rounded-md object-cover [clip-path:polygon(0_0,calc(100%-10px)_0,100%_10px,100%_100%,10px_100%,0_calc(100%-10px))] sm:w-28";
const TABS = ["Pendentes", "Aprovadas", "Recusadas", "Histórico"] as const;
const FIELD_LABEL: Record<SuggestionField, string> = {
  MainStory: "História",
  Explorer: "Explorar",
  Completionist: "Platina",
  PlatformAdd: "Plataforma",
  PlatformRemove: "Plataforma",
  Cover: "Capa",
};

const isPlatform = (field: SuggestionField) => field === "PlatformAdd" || field === "PlatformRemove";
const hours = (minutes: string | null) => (minutes ? `${Math.round(Number(minutes) / 60)}h` : "vazio");
const valueLabel = (s: SuggestionDto) =>
  s.field === "PlatformAdd" ? `+ ${s.newValue}` : s.field === "PlatformRemove" ? `− ${s.newValue}` : hours(s.newValue);
// Plataformas se somam (cada uma é uma escolha); nos outros campos só um valor vale.
const decisionKey = (s: SuggestionDto) => (isPlatform(s.field) ? `${s.field}:${s.newValue}` : s.field);

export function ApprovalsTab({ isOwner }: { isOwner: boolean }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Pendentes");
  const pending = useSuggestions(false);
  const decided = useSuggestions(true, tab !== "Pendentes");
  const groups = groupByGame(pending.data ?? []);
  const wanted = tab === "Aprovadas" ? "Approved" : tab === "Recusadas" ? "Rejected" : null;

  // Um envio é uma pessoa, num jogo, num momento, com o mesmo resultado.
  const history = groupBy(
    (decided.data ?? []).filter((s) => !wanted || s.status === wanted),
    (s) => [s.gameId, s.authorUsername, s.createdAtUtc, s.status, s.decidedByUsername].join()
  );
  const query = tab === "Pendentes" ? pending : decided;

  return (
    <div className="space-y-6">
      <div role="tablist" className="flex flex-wrap gap-1">
        {TABS.map((name) => (
          <button key={name} type="button" role="tab" aria-selected={name === tab} onClick={() => setTab(name)} className={`hud-cut-sm font-hud-mono h-8 px-4 text-xs ${name === tab ? "bg-[#8B5CF6] font-semibold text-white" : "bg-white/[0.05] text-zinc-400 hover:text-white"}`}>
            {name} {name === "Pendentes" && pending.data ? groups.length : ""}
          </button>
        ))}
      </div>

      {!query.data ? (
        <p role="status" className="text-sm text-zinc-400">{query.isError ? "Não foi possível carregar." : "Carregando..."}</p>
      ) : tab === "Pendentes" ? (
        groups.length ? (
          <ul>
            {groups.map((group) => <PendingGame key={group.map((s) => s.id).join()} group={group} isOwner={isOwner} />)}
          </ul>
        ) : (
          <p className="py-16 text-center text-sm text-zinc-400">Tudo em dia. Nenhuma sugestão esperando.</p>
        )
      ) : history.size ? (
        <ul>
          {[...history].map(([key, rows]) => <DecidedEntry key={key} rows={rows} />)}
        </ul>
      ) : (
        <p className="py-16 text-center text-sm text-zinc-400">Nada aqui ainda.</p>
      )}
    </div>
  );
}

/** Um jogo com tudo que chegou sobre ele: iguais somam, diferentes pedem escolha. */
function PendingGame({ group, isOwner }: { group: SuggestionDto[]; isOwner: boolean }) {
  const decide = useDecideSuggestions();
  const { gameTitle, gameCoverUrl } = group[0]!;
  // Ninguém aprova a própria sugestão (o Dono salva direto no jogo).
  const open = group.filter((s) => isOwner || !s.isMine);
  const decisions = [...groupBy(open, decisionKey)].map(([key, rows]) => ({
    key,
    rows,
    // Capas são sempre opções diferentes; o resto junta quem sugeriu o mesmo.
    options: [...groupBy(rows, (s) => s.newValue).values()],
  }));

  // Começa marcado o mais sugerido; no empate ninguém, para a escolha ser sua.
  const [choices, setChoices] = useState<Record<string, string | undefined>>(() =>
    Object.fromEntries(
      decisions.map(({ key, options }) => {
        const most = Math.max(...options.map((o) => o.length));
        const leaders = options.filter((o) => o.length === most);
        return [key, leaders.length === 1 ? leaders[0]![0]!.newValue : undefined];
      })
    )
  );
  const chosen = decisions.filter((d) => choices[d.key]).length;

  const send = (accept: boolean) => {
    const approved = open.filter((s) => accept && choices[decisionKey(s)] === s.newValue);
    decide.mutate({
      approve: approved.map((s) => ({ id: s.id, currentValue: s.currentValue })),
      reject: open.filter((s) => !approved.includes(s)).map((s) => s.id),
    });
  };

  const submissions = [...groupBy(group, (s) => `${s.authorUsername}|${s.createdAtUtc}`).values()];

  return (
    <li className="linha-some flex gap-5 py-5 first:pt-0">
      <img src={gameCoverUrl} alt="" className={COVER} />
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div>
          <p className="text-xl font-bold text-white">{gameTitle}</p>
          <p className="font-hud-mono text-xs text-zinc-400">
            {submissions.length === 1 ? "1 envio" : `${submissions.length} envios juntos`}
          </p>
        </div>

        {decisions.map(({ key, rows, options }) => {
          const { field, currentValue } = rows[0]!;
          return (
            <div key={key} className="space-y-1.5">
              <p className="font-hud-mono text-xs text-zinc-400">
                {FIELD_LABEL[field]}
                {!isPlatform(field) && field !== "Cover" && <span className="text-zinc-500"> · hoje {hours(currentValue)}</span>}
                {rows.some((s) => !isPlatform(field) && s.oldValue !== s.currentValue) && <span className="text-amber-300"> · mudou depois do envio</span>}
                {options.length > 1 && <span className="text-amber-300"> · valores diferentes, escolha um</span>}
              </p>
              <div className="flex flex-wrap gap-1">
                {options.map((option) => {
                  const first = option[0]!;
                  const marked = choices[key] === first.newValue;
                  return (
                    <button key={first.id} type="button" aria-pressed={marked} onClick={() => setChoices((c) => ({ ...c, [key]: marked ? undefined : first.newValue }))} className={`hud-cut-sm font-hud-mono px-3 py-2 text-left ${marked ? "bg-[#8B5CF6] text-white" : "bg-white/[0.05] text-zinc-400 hover:text-white"}`}>
                      {field === "Cover" ? <img src={first.newValue} alt="Capa sugerida" className="aspect-[3/4] w-20 object-cover" /> : <span className="block text-base font-semibold">{valueLabel(first)}</span>}
                      <span className="block text-[11px] opacity-80">{option.map((s) => `@${s.authorUsername}`).join(", ")}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        <ul className="font-hud-mono space-y-0.5 text-xs text-zinc-500">
          {submissions.map(([s]) => (
            <li key={s!.id}>
              @{s!.authorUsername} · {formatAccountDateTimePtBr(s!.createdAtUtc)}
              {s!.note && <span className="text-zinc-300"> · “{s!.note}”</span>}
            </li>
          ))}
        </ul>

        {open.length < group.length && <p className="font-hud-mono text-xs text-amber-300">A sua sugestão espera outro admin.</p>}
        {decide.error && <p role="alert" className="text-sm text-rose-300">{decide.error.message}</p>}

        {open.length > 0 && (
          <div className="flex justify-end gap-4">
            <button type="button" disabled={decide.isPending} onClick={() => send(false)} className="font-hud-mono text-xs text-zinc-400 hover:text-white">Recusar tudo</button>
            <button type="button" disabled={!chosen || decide.isPending} onClick={() => send(true)} style={{ "--cor": "#C4B5FD" } as CSSProperties} className="botao-principal font-hud-mono px-5 py-2 text-xs font-semibold disabled:opacity-40">
              Aprovar {chosen} de {decisions.length}
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

function DecidedEntry({ rows }: { rows: SuggestionDto[] }) {
  const first = rows[0]!;
  const approved = first.status === "Approved";
  const cover = rows.find((s) => s.field === "Cover");

  return (
    <li className="linha-some flex gap-5 py-5 first:pt-0">
      <img src={cover?.oldValue || first.gameCoverUrl} alt="" className={COVER} />
      {cover && (
        <>
          <ArrowRight aria-label="trocar por" className="h-5 w-5 shrink-0 self-center text-[#C4B5FD]" />
          <img src={cover.newValue} alt="Capa sugerida" className={COVER} />
        </>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div>
          <p className="flex flex-wrap items-center gap-2 text-xl font-bold text-white">
            {first.gameTitle}
            <span className={`hud-cut-sm font-hud-mono px-2 py-0.5 text-[11px] uppercase tracking-wider text-[#14100A] ${approved ? "bg-emerald-400" : "bg-rose-400"}`}>{approved ? "Aprovada" : "Recusada"}</span>
          </p>
          {first.note && <p className="text-sm text-zinc-400">“{first.note}”</p>}
        </div>
        <dl className="font-hud-mono flex flex-wrap gap-x-10 gap-y-2">
          {rows.filter((s) => s.field !== "Cover").map((s) => (
            <div key={s.id}>
              <dd className="flex items-baseline gap-2 text-lg text-white">
                {!isPlatform(s.field) && <s className="text-sm text-zinc-500">{hours(s.oldValue)}</s>}
                {valueLabel(s)}
              </dd>
              <dt className="text-xs text-zinc-400">{FIELD_LABEL[s.field]}</dt>
            </div>
          ))}
        </dl>
        <dl className="font-hud-mono grid grid-cols-[6.5rem_minmax(0,1fr)] gap-y-0.5 text-xs">
          <dt className="text-zinc-500">Enviada por</dt>
          <dd className="text-zinc-200">@{first.authorUsername} · {formatAccountDateTimePtBr(first.createdAtUtc)}</dd>
          <dt className="text-zinc-500">{approved ? "Aprovada por" : "Recusada por"}</dt>
          <dd className="text-zinc-200">@{first.decidedByUsername} · {formatAccountDateTimePtBr(first.decidedAtUtc)}</dd>
        </dl>
      </div>
    </li>
  );
}
