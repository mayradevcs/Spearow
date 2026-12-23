import { describe, expect, mock, test } from "bun:test";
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
  test("exibe banner HUD de sessão recente (≤ 14 dias) com mural de personagens e ações de continuar", () => {
    const onOpenLogSession = mock(() => {});
    const onOpenCommandPalette = mock(() => {});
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
          onOpenLogSession={onOpenLogSession}
          onOpenCommandPalette={onOpenCommandPalette}
        />
      </MemoryRouter>
    );

    expect(screen.getByText("@mayra")).toBeInTheDocument();
    expect(screen.getByText(/GÊNERO:\s*Metroidvania/i)).toBeInTheDocument();
    expect(screen.getByText("Olá, Mayra!")).toBeInTheDocument();
    expect(
      screen.getByText("Continue jogando e veja sua história nos games ganhar vida")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Clair Obscur: Expedition 33 no PC")
    ).toBeInTheDocument();
    expect(screen.getByAltText("Gaming Legends Crossover")).toBeInTheDocument();

    const continueBtn = screen.getByTestId("hero-continue-btn");
    expect(continueBtn).toHaveTextContent(/CONTINUAR:\s*Clair Obscur \(PC\)/i);
    fireEvent.click(continueBtn);
    expect(onOpenLogSession).toHaveBeenCalledTimes(1);

    const logAnotherBtn = screen.getByTestId("hero-log-another-btn");
    expect(logAnotherBtn).toHaveTextContent(/REGISTRAR OUTRA SESSÃO/i);
    fireEvent.click(logAnotherBtn);
    expect(onOpenCommandPalette).toHaveBeenCalledTimes(1);

    expect(screen.getByText("Sessão de hoje")).toBeInTheDocument();
    expect(screen.getByText("Sessão de ontem")).toBeInTheDocument();
    expect(screen.getByText("Tempo em sessões")).toBeInTheDocument();
    expect(screen.queryByText("Histórico total")).not.toBeInTheDocument();
    expect(screen.queryByText("Recomendado para você")).not.toBeInTheDocument();
    expect(screen.queryByText("Na Comunidade")).not.toBeInTheDocument();
    expect(screen.queryByText(/2026-11-28T01:46/)).not.toBeInTheDocument();
    expect(
      screen.getAllByText("Clair Obscur: Expedition 33").length
    ).toBeGreaterThan(0);
  });

  test("exibe variante de retorno (> 14 dias sem registrar sessão) com botão REGISTRAR SESSÃO e Último jogo", () => {
    const onOpenLogSession = mock(() => {});
    const onOpenCommandPalette = mock(() => {});
    const staleShelf = mockShelfEntries.map((item, idx) =>
      idx === 0
        ? {
            ...item,
            platform: "PS5",
            lastSessionDate: "2026-11-01",
            logs: item.logs.map((log) => ({ ...log, sessionDate: "2026-11-01" })),
          }
        : {
            ...item,
            lastSessionDate: item.lastSessionDate ? "2026-10-20" : null,
            logs: item.logs.map((log) => ({ ...log, sessionDate: "2026-10-20" })),
          }
    );
    const staleAnalytics = {
      ...mockAnalytics,
      todayDate: "2026-11-28",
      recentSessions: [
        {
          ...mockAnalytics.recentSessions[0]!,
          platform: "PS5",
          sessionDate: "2026-11-01",
        },
      ],
    };

    render(
      <MemoryRouter initialEntries={["/"]}>
        <HomePage
          player={mockPlayerProfile}
          shelf={staleShelf}
          analytics={staleAnalytics}
          friends={mockFriends}
          onRegisterSession={async () => {}}
          onStartGame={async () => {}}
          onOpenLogSession={onOpenLogSession}
          onOpenCommandPalette={onOpenCommandPalette}
        />
      </MemoryRouter>
    );

    expect(
      screen.getByText("Continue Clair Obscur: Expedition 33 no PlayStation 5")
    ).toBeInTheDocument();
    expect(screen.queryByTestId("hero-continue-btn")).not.toBeInTheDocument();

    const logBtn = screen.getByTestId("hero-log-session-btn");
    expect(logBtn).toHaveTextContent(/REGISTRAR SESSÃO/i);
    fireEvent.click(logBtn);
    expect(onOpenCommandPalette).toHaveBeenCalledTimes(1);

    const lastGameBtn = screen.getByTestId("hero-last-game-btn");
    expect(lastGameBtn).toHaveTextContent(
      /Último jogo:\s*Clair Obscur: Expedition 33/i
    );
    fireEvent.click(lastGameBtn);
    expect(onOpenLogSession).toHaveBeenCalledTimes(1);
  });

  test("exibe chamada sem sessão quando a estante tem jogos mas nenhuma sessão registrada", () => {
    const shelfWithoutSessions = mockShelfEntries.map((item) => ({
      ...item,
      lastSessionDate: null,
      logs: [],
    }));
    const analyticsWithoutSessions = {
      ...mockAnalytics,
      recentSessions: [],
      todaySummary: { ...mockAnalytics.todaySummary, totalMinutes: 0, gameTitles: [] },
    };

    render(
      <MemoryRouter initialEntries={["/"]}>
        <HomePage
          player={mockPlayerProfile}
          shelf={shelfWithoutSessions}
          analytics={analyticsWithoutSessions}
          friends={mockFriends}
          onRegisterSession={async () => {}}
          onStartGame={async () => {}}
        />
      </MemoryRouter>
    );

    expect(
      screen.getByText("Registre suas jogatinas e jogue muito mais")
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Você ainda não registrou nenhuma sessão hoje — escolha uma campanha abaixo para continuar."
      )
    ).toBeInTheDocument();
    expect(screen.getByTestId("hero-log-session-btn")).toBeInTheDocument();
    expect(screen.queryByTestId("hero-last-game-btn")).not.toBeInTheDocument();
  });

  test("exibe Pulso da Jornada focado nos últimos 7 dias sem abas duplicadas do Perfil", () => {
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

  test("não exibe estado de estante vazia nem botões de sessão enquanto isShelfLoading for true", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <HomePage
          player={mockPlayerProfile}
          shelf={[]}
          analytics={mockAnalytics}
          friends={mockFriends}
          isShelfLoading
          onRegisterSession={async () => {}}
          onStartGame={async () => {}}
        />
      </MemoryRouter>
    );

    expect(screen.queryByTestId("hero-log-session-btn")).not.toBeInTheDocument();
    expect(screen.queryByTestId("hero-continue-btn")).not.toBeInTheDocument();
    expect(screen.queryByText(/sua estante está vazia/i)).not.toBeInTheDocument();
  });
});
