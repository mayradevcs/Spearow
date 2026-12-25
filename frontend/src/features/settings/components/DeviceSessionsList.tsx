import { formatAccountDateTimePtBr } from "../../../shared/lib/formatters";
import { useAccountMutations, useDeviceSessionsQuery } from "../api/accountApi";
import { FeedbackMessage, useSubmit } from "./fields";

// A ordem importa: Edge e Opera também se anunciam como Chrome, e o Chrome como Safari.
const BROWSERS = [
  ["Edg/", "Edge"],
  ["OPR/", "Opera"],
  ["Firefox/", "Firefox"],
  ["Chrome/", "Chrome"],
  ["Safari/", "Safari"],
] as const;
const SYSTEMS = [
  ["Android", "Android"],
  ["iPhone", "iPhone"],
  ["iPad", "iPad"],
  ["Windows", "Windows"],
  ["Mac OS", "macOS"],
  ["Linux", "Linux"],
] as const;

function describeDevice(userAgent: string | null): string {
  const find = (list: ReadonlyArray<readonly [string, string]>) =>
    list.find(([token]) => userAgent?.includes(token))?.[1];
  return (
    [find(BROWSERS), find(SYSTEMS)].filter(Boolean).join(" no ") ||
    "Dispositivo desconhecido"
  );
}

export function DeviceSessionsList() {
  const sessionsQuery = useDeviceSessionsQuery();
  const { revokeSession, revokeOtherSessions } = useAccountMutations();
  const { isSubmitting, feedback, submit } = useSubmit();
  const sessions = sessionsQuery.data ?? [];

  if (sessionsQuery.isError) {
    return (
      <p role="alert" className="text-xs text-rose-300">
        Não foi possível carregar os dispositivos.
      </p>
    );
  }

  if (sessionsQuery.isPending) {
    return <p className="text-xs text-zinc-400">Carregando dispositivos...</p>;
  }

  return (
    <div className="space-y-4">
      <ul className="divide-y divide-white/[0.08]">
        {sessions.map((session) => (
          <li
            key={session.id}
            className="flex items-center justify-between gap-4 py-3 first:pt-0"
          >
            <span>
              <span className="block text-sm text-zinc-100">
                {describeDevice(session.userAgent)}
              </span>
              <span className="block text-xs text-zinc-400">
                {session.isCurrent
                  ? "Este dispositivo"
                  : `Ativo em ${formatAccountDateTimePtBr(session.lastActiveAtUtc)}`}
              </span>
            </span>
            {!session.isCurrent && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void submit(() => revokeSession(session.id))}
                className="text-xs font-semibold text-rose-300 hover:text-rose-200 disabled:opacity-50"
              >
                Desconectar
              </button>
            )}
          </li>
        ))}
      </ul>

      {sessions.length > 1 && (
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => void submit(revokeOtherSessions)}
          className="rounded-sm border border-white/10 px-4 py-2 text-xs font-semibold text-zinc-200 transition-colors hover:border-white/25 disabled:opacity-50"
        >
          Desconectar todos os outros
        </button>
      )}

      <p className="text-xs text-zinc-500">
        Um dispositivo desconectado pode levar até 15 minutos para perder o
        acesso.
      </p>
      <FeedbackMessage feedback={feedback} />
    </div>
  );
}
