import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { AuthProvider } from "../../src/app/AuthContext";
import { SettingsPage } from "../../src/features/settings/SettingsPage";
import type { FetchLike } from "../../src/shared/api/apiClient";
import type { PlayerProfileDto } from "../../src/shared/api/types";

const player = {
  id: "0193748a-0000-7000-8000-000000000001",
  displayName: "Mayra Silva",
  username: "mayra",
  email: "mayra@exemplo.com",
  isProfilePublic: true,
  createdAtUtc: "2026-01-10T12:00:00Z",
  lastLoginAtUtc: "2026-12-20T12:00:00Z",
  isListedInDiscover: true,
  showActivityToFriends: true,
  allowFriendRequests: true,
  friendListVisibility: "Friends",
} as PlayerProfileDto;

function renderSettings(
  {
    onDeleteAccount = async () => {},
    url = "/configuracoes",
    fetchImpl,
  }: {
    onDeleteAccount?: (currentPassword: string) => Promise<void>;
    url?: string;
    fetchImpl?: FetchLike;
  } = {}
) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider disableAutoRefresh fetchImpl={fetchImpl}>
          <SettingsPage player={player} onDeleteAccount={onDeleteAccount} />
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe("SettingsPage (/configuracoes)", () => {
  test("mostra datas privadas e exige 2 alertas seguidos para excluir tudo", async () => {
    const passwords: string[] = [];
    renderSettings({
      onDeleteAccount: async (currentPassword) => {
        passwords.push(currentPassword);
      },
    });

    expect(screen.getByTestId("account-created-at")).toHaveTextContent(/\d{2}\/\d{2}\/\d{4}/);
    expect(screen.getByTestId("account-last-login")).toHaveTextContent(/\d{2}\/\d{2}\/\d{4}/);

    fireEvent.click(screen.getByRole("button", { name: "Excluir minha conta" }));
    expect(screen.getByText("Passo 1 de 2")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continuar para confirmação final" }));

    const confirmBtn = screen.getByRole("button", { name: "Excluir permanentemente" });
    expect(confirmBtn).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Confirme seu username para excluir"), {
      target: { value: "mayra" },
    });
    expect(confirmBtn).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Confirme com sua senha"), {
      target: { value: "SenhaForte!2026" },
    });
    fireEvent.click(confirmBtn);

    await waitFor(() => expect(passwords).toEqual(["SenhaForte!2026"]));
  });

  test("aba Notificações desliga o aviso de reações", async () => {
    const calls: string[] = [];
    renderSettings({
      url: "/configuracoes?aba=notificacoes",
      fetchImpl: async (input, init) => {
        calls.push(`${init?.method} ${String(input)} ${init?.body ?? ""}`);
        return new Response(null, { status: 204 });
      },
    });

    fireEvent.click(screen.getByRole("switch", { name: "Reações no feed" }));

    await waitFor(() =>
      expect(calls).toContain('PUT /api/account/notifications {"notifyReactions":false}')
    );
  });

  test("aba Privacidade envia os ajustes e lista os dispositivos", async () => {
    const calls: string[] = [];
    renderSettings({
      url: "/configuracoes?aba=privacidade",
      fetchImpl: async (input, init) => {
        calls.push(`${init?.method} ${String(input)} ${init?.body ?? ""}`);
        if (init?.method !== "GET") return new Response(null, { status: 204 });
        return new Response(
          JSON.stringify([
            { id: "a", userAgent: "Chrome/1 Linux", lastActiveAtUtc: null, isCurrent: true },
            { id: "b", userAgent: "Firefox/1 Windows", lastActiveAtUtc: null, isCurrent: false },
          ]),
          { status: 200 }
        );
      },
    });

    expect(await screen.findByText("Chrome no Linux")).toBeInTheDocument();
    expect(screen.getByText("Firefox no Windows")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("switch", { name: "Aparecer no Descobrir" }));

    await waitFor(() =>
      expect(calls.some((c) => c.startsWith("PUT /api/account/privacy"))).toBe(true)
    );
    expect(calls.find((c) => c.startsWith("PUT"))).toContain('"isListedInDiscover":false');
  });

  test("senhas novas diferentes não chamam a API; iguais enviam PUT /api/account/password", async () => {
    const calls: string[] = [];
    renderSettings({
      fetchImpl: async (input, init) => {
        if (init?.method !== "GET") calls.push(`${init?.method} ${String(input)}`);
        return new Response(null, { status: 204 });
      },
    });

    const fill = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    const submit = screen.getByRole("button", { name: "Alterar senha" });

    fill("Senha atual", "SenhaAntiga123");
    fill("Nova senha (mínimo 8 caracteres)", "SenhaNova123");
    fill("Repita a nova senha", "Diferente123");
    fireEvent.submit(submit.closest("form")!);
    expect(screen.getByRole("alert")).toHaveTextContent("não coincidem");
    expect(calls).toEqual([]);

    fill("Repita a nova senha", "SenhaNova123");
    fireEvent.submit(submit.closest("form")!);

    expect(await screen.findByRole("status")).toHaveTextContent("Senha alterada");
    expect(calls).toEqual(["PUT /api/account/password"]);
  });

  test("envia a visibilidade da lista de amigos e a troca de username com o aviso", async () => {
    const calls: string[] = [];
    const fetchImpl: FetchLike = async (input, init) => {
      calls.push(`${init?.method} ${String(input)} ${init?.body ?? ""}`);
      if (init?.method === "GET") return new Response("[]", { status: 200 });
      if (init?.method === "POST") return new Response(null, { status: 401 });
      return new Response(null, { status: 204 });
    };

    const privacy = renderSettings({ url: "/configuracoes?aba=privacidade", fetchImpl });
    fireEvent.change(screen.getByLabelText("Quem pode ver sua lista de amigos"), {
      target: { value: "Nobody" },
    });
    await waitFor(() =>
      expect(calls.some((c) => c.includes('"friendListVisibility":"Nobody"'))).toBe(true)
    );
    privacy.unmount();

    renderSettings({ fetchImpl });
    expect(screen.getByText(/fica livre para outra pessoa usar/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Novo username"), { target: { value: "novonick" } });
    fireEvent.change(screen.getByLabelText("Senha atual para trocar o username"), {
      target: { value: "SenhaForte123" },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Trocar username" }).closest("form")!);

    await waitFor(() =>
      expect(calls.some((c) => c.startsWith("PUT /api/account/username"))).toBe(true)
    );
  });
});
