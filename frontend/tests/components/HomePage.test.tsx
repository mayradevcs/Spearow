import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { HomePage } from "../../src/features/home/HomePage";
import {
  mockAnalytics,
  mockFriends,
  mockPlayerProfile,
  mockShelfEntries,
} from "../fixtures/mockData";

describe("HomePage (/)", () => {
  test("exibe saudação limpa sem mocks, KPI Tempo em sessões, patente e Jogando Agora com data formatada", () => {
    const shelfWithIsoTimestamp = mockShelfEntries.map((item, idx) =>
      idx === 0
        ? { ...item, lastSessionDate: "2026-11-28T01:46:22.621+00:00" }
        : item
    );

    render(
      <MemoryRouter initialEntries={["/"]}>
        <HomePage
          player={mockPlayerProfile}
          shelf={shelfWithIsoTimestamp}
          analytics={mockAnalytics}
          friends={mockFriends}
          onRegisterSession={async () => {}}
          onStartGame={async () => {}}
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/Hoje você já registrou 1,5 h/i)).toBeInTheDocument();
    expect(screen.getByText("Sessão de hoje")).toBeInTheDocument();
    expect(screen.getByText("Sessão de ontem")).toBeInTheDocument();
    expect(screen.getByText("Tempo em sessões")).toBeInTheDocument();
    expect(screen.queryByText("Histórico total")).not.toBeInTheDocument();
    expect(screen.queryByText("Recomendado para você")).not.toBeInTheDocument();
    expect(screen.queryByText("Na Comunidade")).not.toBeInTheDocument();
    expect(screen.queryByText(/2026-11-28T01:46/)).not.toBeInTheDocument();
    expect(screen.getByTestId("home-rank-card")).toBeInTheDocument();
    expect(
      screen.getAllByText("Clair Obscur: Expedition 33").length
    ).toBeGreaterThan(0);
  });

  test("exibe Pulso da Jornada focado nos últimos 7 dias sem abas duplicadas do Perfil e abre modal de patente", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <HomePage
          player={mockPlayerProfile}
          shelf={mockShelfEntries}
          analytics={mockAnalytics}
          friends={mockFriends}
          onRegisterSession={async () => {}}
          onStartGame={async () => {}}
        />
      </MemoryRouter>
    );

    expect(screen.getByTestId("home-rhythm-bars")).toBeInTheDocument();
    expect(screen.getByTestId("home-7day-pulse")).toBeInTheDocument();
    expect(screen.getByTestId("home-friends-ticker")).toBeInTheDocument();
    expect(screen.getByTestId("home-friends-ticker")).toHaveTextContent("Lucas Andrade");
    expect(screen.getByTestId("home-friends-ticker")).not.toHaveTextContent("Beatriz Costa");
    expect(screen.getByText("Últimos registros de sessão")).toBeInTheDocument();
    expect(
      screen.queryByRole("tab", { name: /DNA Gamer/i })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("home-rank-card"));
    expect(screen.getByTestId("profile-rank-modal")).toBeInTheDocument();
  });

  test("exibe apenas Quero Jogar e Pausados na fila (sem Zerados), exige mínimo de 3 jogos no sorteio O que eu vou jogar hoje? e permite sortear com 3+", async () => {
    const shelfWithThreeEligible = [
      ...mockShelfEntries,
      {
        ...mockShelfEntries[1]!,
        id: "shelf-extra-paused",
        gameId: "game-extra-paused",
        title: "Celeste",
        status: "pausados" as const,
      },
    ];

    const { rerender } = render(
      <MemoryRouter initialEntries={["/"]}>
        <HomePage
          player={mockPlayerProfile}
          shelf={mockShelfEntries}
          analytics={mockAnalytics}
          friends={mockFriends}
          onRegisterSession={async () => {}}
          onStartGame={async () => {}}
        />
      </MemoryRouter>
    );

    // Com apenas 2 jogos elegíveis no mockShelfEntries, exibe aviso de +1 e botão desabilitado
    expect(screen.getByText("O que eu vou jogar hoje?")).toBeInTheDocument();
    expect(screen.getByTestId("backlog-roulette-min-notice")).toHaveTextContent(
      "Adicione +1 para conseguir sortear nas categorias selecionadas"
    );
    expect(screen.getByTestId("backlog-roulette-btn")).toBeDisabled();

    // Com 3 jogos elegíveis, habilita o sorteio entre todas as categorias
    rerender(
      <MemoryRouter initialEntries={["/"]}>
        <HomePage
          player={mockPlayerProfile}
          shelf={shelfWithThreeEligible}
          analytics={mockAnalytics}
          friends={mockFriends}
          onRegisterSession={async () => {}}
          onStartGame={async () => {}}
        />
      </MemoryRouter>
    );

    expect(screen.getByTestId("backlog-roulette-btn")).not.toBeDisabled();
    fireEvent.click(screen.getByTestId("backlog-roulette-btn"));
    expect(
      await screen.findByTestId("backlog-roulette-result", {}, { timeout: 3000 })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Sorteado para sua próxima sessão/i)
    ).toBeInTheDocument();

    // Ao filtrar apenas Quero Jogar (1 jogo), exige +2 nessa categoria
    const rafflePanel = screen.getByTestId("home-raffle-panel");
    fireEvent.click(
      within(rafflePanel).getByRole("button", { name: /Jogando Agora/i })
    );
    fireEvent.click(
      within(rafflePanel).getByRole("button", { name: /Pausados/i })
    );
    expect(screen.getByTestId("backlog-roulette-min-notice")).toHaveTextContent(
      "Adicione +2 para conseguir sortear nessa categoria"
    );
    expect(screen.getByTestId("backlog-roulette-btn")).toBeDisabled();

    expect(
      screen.queryByRole("tab", { name: /Zerados/i })
    ).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Quero Jogar/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Pausados/i })).toBeInTheDocument();
  });

  test("exibe estado vazio (community_invite_card) interativo quando a estante está vazia", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <HomePage
          player={mockPlayerProfile}
          shelf={[]}
          analytics={mockAnalytics}
          friends={mockFriends}
          onRegisterSession={async () => {}}
          onStartGame={async () => {}}
        />
      </MemoryRouter>
    );

    expect(screen.getByTestId("community_invite_card")).toBeInTheDocument();
    expect(screen.getByText(/sua estante está vazia/i)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Cadastrar meu primeiro jogo" })
    ).toHaveAttribute("href", "/catalogo");
    expect(
      screen.getByRole("link", { name: "Conhecer a comunidade" })
    ).toHaveAttribute("href", "/perfil?aba=amigos");

    // Clicar no passo 03 atualiza o preview de Save Slot
    fireEvent.click(screen.getByRole("button", { name: /03 \/\/ SAVE SLOT/i }));
    expect(screen.getByText("EXEMPLO DE SAVE SLOT")).toBeInTheDocument();
  });

  test("não exibe Noob nem estado de estante vazia enquanto isShelfLoading for true", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <HomePage
          player={mockPlayerProfile}
          shelf={[]}
          analytics={mockAnalytics}
          friends={mockFriends}
          progression={null}
          isShelfLoading
          onRegisterSession={async () => {}}
          onStartGame={async () => {}}
        />
      </MemoryRouter>
    );

    expect(screen.getByTestId("home-rank-card-skeleton")).toBeInTheDocument();
    expect(screen.queryByTestId("home-rank-card")).not.toBeInTheDocument();
    expect(screen.queryByText("Noob")).not.toBeInTheDocument();
    expect(screen.queryByText(/sua estante está vazia/i)).not.toBeInTheDocument();
  });
});
