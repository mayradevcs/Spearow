import { useState, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import type { PlayerProfileDto } from "../../shared/api/types";
import { formatAccountDateTimePtBr } from "../../shared/lib/formatters";
import { ChangeEmailForm } from "./components/ChangeEmailForm";
import { ChangePasswordForm } from "./components/ChangePasswordForm";
import { ChangeUsernameForm } from "./components/ChangeUsernameForm";
import { DeleteAccountDialog } from "./components/DeleteAccountDialog";
import { DeviceSessionsList } from "./components/DeviceSessionsList";
import { ExportDataButton } from "./components/ExportDataButton";
import { NotificationToggles } from "./components/NotificationToggles";
import { PrivacyToggles } from "./components/PrivacyToggles";
import { TwoFactorSettings } from "./components/TwoFactorSettings";
import { hasRole } from "../../shared/lib/roles";

interface SettingsPageProps {
  player: PlayerProfileDto;
  onDeleteAccount: (currentPassword: string) => Promise<void>;
}

const TABS = [
  { key: "conta", label: "Conta" },
  { key: "privacidade", label: "Privacidade" },
  { key: "notificacoes", label: "Notificações" },
] as const;

function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-4 border-t border-white/[0.08] py-8 md:grid-cols-[12rem_1fr]">
      <h2 className="text-sm font-semibold text-zinc-100">{title}</h2>
      <div className="max-w-md">{children}</div>
    </section>
  );
}

export function SettingsPage({
  player,
  onDeleteAccount,
}: SettingsPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = TABS.find((tab) => tab.key === searchParams.get("aba"))?.key ?? "conta";
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="pb-4 text-2xl font-bold text-zinc-100">Configurações</h1>

      <nav aria-label="Seções das configurações" className="flex gap-6 pb-2">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-current={activeTab === tab.key ? "page" : undefined}
            onClick={() =>
              setSearchParams(tab.key === "conta" ? {} : { aba: tab.key })
            }
            className={`border-b-2 pb-2 text-sm font-semibold transition-colors ${
              activeTab === tab.key
                ? "border-[#8B5CF6] text-zinc-100"
                : "border-transparent text-zinc-400 hover:text-zinc-100"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === "notificacoes" ? (
        <SettingsSection title="Sininho">
          <NotificationToggles player={player} />
        </SettingsSection>
      ) : activeTab === "privacidade" ? (
        <>
          <SettingsSection title="Quem vê você">
            <PrivacyToggles player={player} />
          </SettingsSection>
          <SettingsSection title="Dispositivos conectados">
            <DeviceSessionsList />
          </SettingsSection>
        </>
      ) : (
        <>
          <SettingsSection title="Username">
            <ChangeUsernameForm
              currentUsername={player.username}
              availableAtUtc={player.usernameChangeAvailableAtUtc}
            />
          </SettingsSection>

          <SettingsSection title="E-mail">
            <ChangeEmailForm currentEmail={player.email} />
          </SettingsSection>

          <SettingsSection title="Senha">
            <ChangePasswordForm />
          </SettingsSection>

          <SettingsSection title="Duas etapas">
            <TwoFactorSettings required={hasRole(player.role, "Moderator")} />
          </SettingsSection>

          <SettingsSection title="Sua conta">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-zinc-400">Conta criada em</dt>
                <dd
                  data-testid="account-created-at"
                  className="tabular-nums text-zinc-100"
                >
                  {formatAccountDateTimePtBr(player.createdAtUtc)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-zinc-400">Último acesso</dt>
                <dd
                  data-testid="account-last-login"
                  className="tabular-nums text-zinc-100"
                >
                  {formatAccountDateTimePtBr(player.lastLoginAtUtc)}
                </dd>
              </div>
            </dl>
          </SettingsSection>

          <SettingsSection title="Seus dados">
            <ExportDataButton username={player.username} />
          </SettingsSection>

          <SettingsSection title="Excluir conta">
            <p className="text-xs leading-relaxed text-zinc-400">
              Apaga seu perfil, estante, sessões, notas de checkpoint e amizades.{" "}
              <strong className="text-rose-200">
                Esta operação não tem reversão.
              </strong>
            </p>
            <button
              type="button"
              onClick={() => setDeleteDialogOpen(true)}
              className="mt-3 rounded-sm border border-rose-500/60 bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/25 hover:text-white"
            >
              Excluir minha conta
            </button>
          </SettingsSection>
        </>
      )}

      {deleteDialogOpen && (
        <DeleteAccountDialog
          username={player.username}
          onCancel={() => setDeleteDialogOpen(false)}
          onDeleteAccount={onDeleteAccount}
          onDeleted={() => setDeleteDialogOpen(false)}
        />
      )}
    </div>
  );
}
