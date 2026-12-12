import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { ProfilePage } from "../../src/features/profile/ProfilePage";
import type { UpdateProfilePayload } from "../../src/features/profile/components/ProfileHeaderCard";
import {
  mockAnalytics,
  mockFriends,
  mockPlayerProfile,
  mockShelfEntries,
} from "../../src/shared/api/mockData";

function renderProfile(
  initialEntry: string,
  onUpdateProfile: (payload: UpdateProfilePayload) => Promise<void> = async () => {}
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ProfilePage
        player={mockPlayerProfile}
        shelf={mockShelfEntries}
        analytics={mockAnalytics}
        friends={mockFriends}
        onUpdateProfile={onUpdateProfile}
        onToggleFriend={async () => {}}
        onStartGame={async () => {}}
        onRegisterSession={async () => {}}
        onCompleteGame={async () => {}}
        onMoveStatus={async () => {}}
      />
    </MemoryRouter>
  );
}

describe("ProfilePage (/perfil) — Bento Grid HUD e Editor Completo", () => {
  test("renderiza Gamer Card HUD com Ambient Cover Glow, controle SVG hover, vitrine Quero Jogar/Zerados e sem porcentagens", () => {
    const { container } = renderProfile("/perfil");

    expect(screen.getByText("Mayra Silva")).toBeInTheDocument();
    expect(screen.getByText("@mayra")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Editar perfil" })).toBeInTheDocument();
    expect(screen.getByText("[ PC ]")).toBeInTheDocument();
    expect(screen.getByText("[ METROIDVANIA ]")).toBeInTheDocument();

    const glow = screen.getByTestId("profile-ambient-glow");
    expect(glow).toHaveClass("blur-3xl");
    expect(glow).toHaveClass("opacity-20");
    expect(glow).toHaveClass("saturate-150");

    // Desenho vetorial estático do controle no fundo do perfil (sem hover)
    const gamepadArt = screen.getByTestId("profile-gamepad-art");
    expect(gamepadArt).toBeInTheDocument();
    expect(gamepadArt.className).not.toContain("group-hover");

    // Bento Grid + vitrine de Quero Jogar e Zerados
    expect(screen.getByTestId("bento-playing-now")).toBeInTheDocument();
    expect(screen.getByTestId("bento-telemetry")).toBeInTheDocument();
    expect(screen.getByTestId("activity-matrix")).toBeInTheDocument();
    expect(screen.getByTestId("bento-shelf-highlights")).toBeInTheDocument();
    expect(screen.getByTestId("bento-recent-sessions")).toBeInTheDocument();
    expect(screen.getByText("Elden Ring")).toBeInTheDocument();
    expect(screen.getByText("Hollow Knight")).toBeInTheDocument();

    // Regra rígida: zero porcentagens ou contadores quebrados
    expect(container.textContent).not.toMatch(/%/);
    expect(container.textContent).not.toContain("• 0");
  });

  test("permite editar foto, nome, descrição e plataforma mantendo nickname único bloqueado", async () => {
    const submitted: UpdateProfilePayload[] = [];
    renderProfile("/perfil", async (payload) => {
      submitted.push(payload);
    });

    fireEvent.click(screen.getByRole("button", { name: "Editar perfil" }));

    const lockedNick = screen.getByLabelText("Nickname único") as HTMLInputElement;
    expect(lockedNick).toBeDisabled();
    expect(lockedNick).toHaveValue("@mayra");

    fireEvent.change(screen.getByLabelText("Nome de exibição"), {
      target: { value: "Mayra HUD" },
    });
    fireEvent.change(screen.getByLabelText("Descrição"), {
      target: { value: "Zerando RPGs clássicos sem pressa." },
    });
    fireEvent.change(screen.getByLabelText("Plataforma"), {
      target: { value: "Nintendo Switch" },
    });
    fireEvent.change(screen.getByLabelText("URL da foto de perfil"), {
      target: { value: "https://example.com/avatar.png" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => {
      expect(submitted).toHaveLength(1);
    });

    expect(submitted[0]).toEqual({
      displayName: "Mayra HUD",
      bio: "Zerando RPGs clássicos sem pressa.",
      favoritePlatform: "Nintendo Switch",
      avatarColor: "violet",
      avatarUrl: "https://example.com/avatar.png",
    });

    expect(
      await screen.findByText(/Perfil atualizado com sucesso!/i)
    ).toBeInTheDocument();
  });

  test("aba Jogando & Fila (?aba=jogos) permite filtrar Jogando Agora, Quero Jogar e Zerados sem porcentagens", () => {
    const { container } = renderProfile("/perfil?aba=jogos");

    expect(screen.getByTestId("profile-shelf-grid")).toBeInTheDocument();
    expect(screen.getByText("JOGANDO")).toBeInTheDocument();
    expect(screen.getByText("QUERO JOGAR")).toBeInTheDocument();
    expect(screen.getByText("ZERADO")).toBeInTheDocument();

    // Filtrar apenas Quero Jogar
    fireEvent.click(screen.getByRole("button", { name: /Quero Jogar/i }));
    expect(screen.getByText("Elden Ring")).toBeInTheDocument();
    expect(screen.queryByText("Hollow Knight")).not.toBeInTheDocument();

    // Filtrar apenas Zerados
    fireEvent.click(screen.getByRole("button", { name: /Zerados/i }));
    expect(screen.getByText("Hollow Knight")).toBeInTheDocument();
    expect(screen.queryByText("Elden Ring")).not.toBeInTheDocument();

    expect(container.textContent).not.toMatch(/%/);
    expect(container.textContent).not.toContain("• 0");
  });

  test("aba Sessões (?aba=sessoes) renderiza timeline vertical sem caixas redundantes nem porcentagens", () => {
    const { container } = renderProfile("/perfil?aba=sessoes");

    expect(screen.getByTestId("sessions-timeline")).toBeInTheDocument();
    expect(screen.getByText("Clair Obscur: Expedition 33")).toBeInTheDocument();
    expect(screen.getByText("1h 30m")).toBeInTheDocument();
    expect(
      screen.getByText("Ato II — combate por turnos incrível.")
    ).toBeInTheDocument();

    expect(screen.queryByText("Média por sessão")).not.toBeInTheDocument();
    expect(container.textContent).not.toMatch(/%/);
    expect(container.textContent).not.toContain("• 0");
  });

  test("aba Amigos (?aba=amigos) exibe avatares com iniciais, jogo atual e sem porcentagens", () => {
    const { container } = renderProfile("/perfil?aba=amigos");

    expect(screen.getByText("Descobrir na comunidade")).toBeInTheDocument();
    expect(screen.getByText("LA")).toBeInTheDocument();
    expect(screen.getByText("BC")).toBeInTheDocument();
    expect(screen.getByText("Elden Ring")).toBeInTheDocument();
    expect(screen.getByText("Hollow Knight")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Amigo" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Adicionar" }).length).toBeGreaterThan(0);

    expect(container.textContent).not.toMatch(/%/);
  });
});
