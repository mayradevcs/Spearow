import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Bell, Check, CheckCheck, X } from "lucide-react";
import { buildProfilePath, ROUTES } from "../../../app/routes/paths";
import type { NotificationItemDto } from "../../../shared/api/types";
import {
  formatRelativeTimePtBr,
  getAvatarInitials,
} from "../../../shared/lib/formatters";
import {
  useNotificationActions,
  useNotificationsQuery,
} from "../api/notificationsApi";

const STANDALONE = ["Warning", "SuggestionsWaiting", "SuggestionApproved", "SuggestionRejected"];

const STAFF_LINKS: Record<string, string> = {
  SuggestionsWaiting: `${ROUTES.STAFF}?aba=aprovacoes`,
  StaffNoteAdded: `${ROUTES.STAFF}?aba=pessoas&filtro=noted`,
  Report: `${ROUTES.STAFF}?aba=pessoas&filtro=noted`,
  SanctionByStaff: `${ROUTES.STAFF}?aba=pessoas&filtro=punished`,
};

function getNotificationMessage(item: NotificationItemDto): string {
  if (item.message) return item.message;
  if (item.type === "FriendRequestAccepted") {
    return "aceitou seu pedido de amizade.";
  }
  return "enviou um pedido de amizade.";
}

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const { unreadCount, items, isError } = useNotificationsQuery();
  const { markAsRead, markAllAsRead, acceptRequest, declineRequest } =
    useNotificationActions();

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const runAction = async (action: () => Promise<void>) => {
    setActionError(null);
    try {
      await action();
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Não foi possível concluir. Tente novamente."
      );
    }
  };

  const respond = async (
    item: NotificationItemDto,
    action: (requestId: string) => Promise<void>
  ) => {
    setBusyId(item.id);
    await runAction(() => action(item.referenceId));
    setBusyId(null);
  };

  const handleMarkAll = async () => {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    await runAction(markAllAsRead);
    setMarkingAll(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Notificações"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
        className={`relative inline-flex h-8 items-center gap-1.5 rounded-sm border px-2.5 text-xs transition-colors ${
          open
            ? "border-[#38BDF8]/55 bg-[#161C2B] text-white"
            : "border-white/[0.08] bg-[#111622] text-zinc-300 hover:border-[#38BDF8]/40 hover:text-white"
        }`}
      >
        <Bell className="h-3.5 w-3.5 shrink-0" />
        {unreadCount > 0 && (
          <span
            data-testid="notifications-unread-count"
            className="font-hud-mono tabular-nums rounded-[2px] border border-[#38BDF8]/45 bg-[#38BDF8]/15 px-1.5 py-0.5 text-[0.625rem] font-semibold leading-none text-[#7DD3FC]"
          >
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Central de notificações"
          data-testid="notifications-popover"
          className="absolute right-0 top-full z-50 mt-2 w-[340px] max-w-[calc(100vw-2rem)] rounded-sm border border-white/[0.12] bg-[#111622] shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0B0F17] px-3.5 py-2.5">
            <span className="font-hud-mono text-[0.6875rem] font-semibold uppercase tracking-wider text-zinc-200">
              Notificações
            </span>
            <button
              type="button"
              disabled={unreadCount === 0 || markingAll}
              onClick={() => void handleMarkAll()}
              className="font-hud-mono inline-flex items-center gap-1 rounded-[2px] border border-white/[0.08] bg-[#111622] px-2 py-1 text-[0.625rem] uppercase tracking-wider text-zinc-300 transition-colors hover:border-[#38BDF8]/45 hover:text-[#7DD3FC] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <CheckCheck className="h-3 w-3" />
              <span>Marcar todas como lidas</span>
            </button>
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-white/[0.06]">
            {(actionError || isError) && (
              <p role="alert" className="px-3.5 py-2 text-xs text-rose-300">
                {actionError ?? "Não foi possível carregar as notificações."}
              </p>
            )}
            {isError && items.length === 0 ? null : items.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="font-hud-mono text-xs uppercase tracking-wider text-zinc-400">
                  Nenhuma notificação
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Pedidos de amizade e avisos aparecerão aqui.
                </p>
              </div>
            ) : (
              items.map((item) => {
                const isBusy = busyId === item.id;
                const profilePath = buildProfilePath(item.actorUsername);
                const standalone = STANDALONE.includes(item.type);
                const link =
                  item.type === "ActivityReaction"
                    ? `${ROUTES.FEED}?${new URLSearchParams({ atividade: item.referenceId, acao: item.referenceKind ?? "" })}`
                    : STAFF_LINKS[item.type];
                const openItem = () => {
                  setOpen(false);
                  if (!item.isRead && !item.canRespond) {
                    void runAction(() => markAsRead(item.id));
                  }
                };

                return (
                  <div
                    key={item.id}
                    data-testid={`notification-item-${item.id}`}
                    className={`px-3.5 py-3 transition-colors ${
                      item.isRead ? "bg-[#111622]" : "bg-[#161C2B]"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {!standalone && (
                        <Link
                          to={profilePath}
                          onClick={() => setOpen(false)}
                          className="font-hud-mono flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-white/10 bg-[#0B0F17] text-[0.6875rem] font-bold text-[#7DD3FC] hover:border-[#38BDF8]/50"
                        >
                          {item.actorAvatarUrl ? (
                            <img
                              src={item.actorAvatarUrl}
                              alt={item.actorDisplayName}
                              className="h-full w-full rounded-sm object-cover"
                            />
                          ) : (
                            getAvatarInitials(item.actorDisplayName)
                          )}
                        </Link>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="text-xs leading-relaxed text-zinc-300">
                          {!standalone && (
                            <>
                              <Link to={profilePath} onClick={openItem} className="font-semibold text-zinc-100 hover:text-[#38BDF8]">
                                {item.actorDisplayName}
                              </Link>{" "}
                            </>
                          )}
                          {link ? (
                            <Link to={link} onClick={openItem} className="hover:text-[#38BDF8]">
                              {getNotificationMessage(item)}
                            </Link>
                          ) : (
                            getNotificationMessage(item)
                          )}
                        </p>

                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="font-hud-mono text-[0.625rem] text-zinc-500">
                            {!standalone && `@${item.actorUsername} · `}
                            {formatRelativeTimePtBr(item.createdAtUtc)}
                          </span>

                          {!item.isRead && !item.canRespond && (
                            <button
                              type="button"
                              onClick={() => void runAction(() => markAsRead(item.id))}
                              className="font-hud-mono text-[0.625rem] text-[#38BDF8] hover:underline"
                            >
                              Marcar lida
                            </button>
                          )}
                        </div>

                        {item.type === "FriendRequestReceived" &&
                          item.canRespond && (
                            <div className="mt-2.5 flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void respond(item, acceptRequest)}
                                className="font-hud-mono inline-flex items-center gap-1 rounded-[2px] border border-[#10B981]/50 bg-[#10B981]/15 px-2.5 py-1 text-[0.6875rem] font-semibold text-[#6EE7B7] transition-colors hover:bg-[#10B981]/25 disabled:opacity-50"
                              >
                                <Check className="h-3 w-3" />
                                <span>Aceitar</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void respond(item, declineRequest)}
                                className="font-hud-mono inline-flex items-center gap-1 rounded-[2px] border border-white/[0.12] bg-[#0B0F17] px-2.5 py-1 text-[0.6875rem] font-semibold text-zinc-300 transition-colors hover:border-rose-500/45 hover:text-rose-200 disabled:opacity-50"
                              >
                                <X className="h-3 w-3" />
                                <span>Recusar</span>
                              </button>
                            </div>
                          )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
