import { Link } from "react-router";
import { buildProfilePath } from "../../../app/routes/paths";
import { PlatformIcon } from "../../../shared/ui/PlatformIcon";
import type { CompletionTier } from "../../../shared/api/types";
import {
  COMPLETED_TIER_LABEL,
  COMPLETION_TIER_TEXT_CLASS,
  SHELF_STATUS_TEXT_CLASS,
} from "../../../shared/constants/shelfStatus";
import {
  formatDurationCompact,
  formatRelativeTimePtBr,
  getAvatarInitials,
} from "../../../shared/lib/formatters";
import type { ActivityAction, FeedEntry, Person } from "../api/feedApi";
import { Reactions } from "./Reactions";

const ACTIONS = {
  LoggedSession: { verb: "jogou", color: SHELF_STATUS_TEXT_CLASS["jogando-agora"] },
  StartedGame: { verb: "começou a jogar", color: SHELF_STATUS_TEXT_CLASS["jogando-agora"] },
  CompletedGame: { verb: "zerou", color: SHELF_STATUS_TEXT_CLASS.finalizados },
  AddedToWantToPlay: { verb: "quer jogar", color: SHELF_STATUS_TEXT_CLASS["quero-jogar"] },
  PausedGame: { verb: "pausou", color: SHELF_STATUS_TEXT_CLASS.pausados },
} as const;

const scrollToCard = (card: HTMLLIElement | null) => card?.scrollIntoView?.({ block: "center" });

const titleOf = (entry: FeedEntry) => entry.dlcName ?? entry.gameTitle;

function Avatar({ name, url, className }: { name: string; url: string | null; className: string }) {
  return url ? (
    <img src={url} alt="" className={`object-cover ${className}`} />
  ) : (
    <span
      aria-hidden="true"
      className={`font-hud-mono flex items-center justify-center bg-[#1a2030] text-[0.625rem] font-bold text-[#D8B4FE] ${className}`}
    >
      {getAvatarInitials(name)}
    </span>
  );
}

function Cover({ entry }: { entry: FeedEntry }) {
  const url = entry.dlcCoverUrl ?? entry.coverUrl;
  const shape = "hud-cut-sm aspect-[2/3] w-16 shrink-0 self-start";
  return url ? (
    <img src={url} alt={titleOf(entry)} title={titleOf(entry)} loading="lazy" className={`${shape} object-cover`} />
  ) : (
    <span role="img" aria-label={titleOf(entry)} className={`${shape} bg-[#161C2B]`} />
  );
}

function Platform({ platform }: { platform: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-zinc-200">
      <PlatformIcon platform={platform} className="h-4 w-4 shrink-0 text-zinc-400" />
      {platform}
    </span>
  );
}

function Tier({ tier }: { tier: CompletionTier }) {
  return <span className={COMPLETION_TIER_TEXT_CLASS[tier]}>{COMPLETED_TIER_LABEL[tier]}</span>;
}

function Also({ people, action }: { people: Person[]; action: ActivityAction }) {
  const names = people.map((person) => (person.isViewer ? "Você" : person.displayName));
  const who =
    names.length > 3
      ? `${names.slice(0, 2).join(", ")} e mais ${names.length - 2}`
      : new Intl.ListFormat("pt-BR").format(names);
  const plural = names.length > 1;
  const verb =
    action === "AddedToWantToPlay" ? `${plural ? "querem" : "quer"} jogar` : plural ? "zeraram" : "zerou";

  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-xs text-slate-400">
      <span aria-hidden="true" className="flex -space-x-2">
        {people.slice(0, 5).map((person) => (
          <Avatar
            key={person.userId}
            name={person.displayName}
            url={person.avatarUrl}
            className="h-6 w-6 rounded-full ring-2 ring-[#0b0f19]"
          />
        ))}
      </span>
      {who} também {verb}
    </span>
  );
}

function Details({ entry, grouped }: { entry: FeedEntry; grouped: boolean }) {
  const { platform, completionTier: tier, also, checkpointNote: note, durationMinutes } = entry;
  return (
    <>
      {(platform || tier) && (
        <p className="font-hud-mono mt-1 flex flex-wrap items-center gap-x-1.5 text-xs">
          {platform && <Platform platform={platform} />}
          {platform && tier && (
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
          )}
          {tier && <Tier tier={tier} />}
        </p>
      )}
      {entry.dlcName && <p className="mt-1 text-xs text-slate-400">DLC de {entry.gameTitle}</p>}
      {grouped && durationMinutes !== null && (
        <p className="font-hud-mono mt-1 text-xs text-slate-400">{formatDurationCompact(durationMinutes)}</p>
      )}
      {also && (
        <p className="mt-2">
          <Also people={also} action={entry.action} />
        </p>
      )}
      {note && <p className="mt-2 break-words text-sm leading-relaxed text-slate-200">“{note}”</p>}
    </>
  );
}

export function FeedEvent({ entries, target }: { entries: FeedEntry[]; target: boolean }) {
  const first = entries[0]!;
  const { verb, color } = ACTIONS[first.action];
  const single = entries.length === 1;
  const profile = buildProfilePath(first.username);

  return (
    <li
      ref={target ? scrollToCard : undefined}
      aria-current={target || undefined}
      className="linha-some flex gap-3 rounded-sm py-3 aria-[current=true]:bg-[#7C3AED]/15 aria-[current=true]:px-2 has-[[aria-expanded=true]]:relative has-[[aria-expanded=true]]:z-10"
    >
      <Link to={profile} aria-label={`Perfil de ${first.displayName}`} className="shrink-0 self-start">
        <Avatar name={first.displayName} url={first.avatarUrl} className="hud-cut-sm h-11 w-11" />
      </Link>
      {single && <Cover entry={first} />}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 text-sm leading-snug text-slate-300">
            <Link to={profile} className="font-semibold text-white hover:text-[#D8B4FE]">
              {first.isViewer ? "Você" : first.displayName}
            </Link>{" "}
            <span className={color}>{verb}</span>{" "}
            <span className="font-semibold text-white">{single ? titleOf(first) : `${entries.length} jogos`}</span>
            {single && first.durationMinutes !== null && ` por ${formatDurationCompact(first.durationMinutes)}`}
          </p>
          <time dateTime={first.occurredAtUtc} className="font-hud-mono shrink-0 text-xs text-slate-400">
            {formatRelativeTimePtBr(first.occurredAtUtc)}
          </time>
        </div>
        {single ? (
          <Details entry={first} grouped={false} />
        ) : (
          <ul className="mt-2 flex flex-wrap items-start gap-x-6 gap-y-3">
            {entries.map((entry) => (
              <li key={`${entry.action}-${entry.id}`} className="flex gap-3">
                <Cover entry={entry} />
                <div className="w-40">
                  <Details entry={entry} grouped />
                </div>
              </li>
            ))}
          </ul>
        )}
        <Reactions entries={entries} />
      </div>
    </li>
  );
}
