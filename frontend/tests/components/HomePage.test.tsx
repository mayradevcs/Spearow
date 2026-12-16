import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { HomePage } from "../../src/features/home/HomePage";
import {
  mockAnalytics,
  mockFriends,
  mockPlayerProfile,
  mockShelfEntries,
} from "../fixtures/mockData";

describe("HomePage (/)", () => {
  test("exibe saudação ativa com horas de hoje, sessões, patente, recomendação e seção Jogando Agora", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <HomePage
          player={mockPlayerProfile}
          shelf={mockShelfEntries}
          analytics={mockAnalytics}
          friends={mockFriends}
          onRegisterSession={async () => {}}
          onStartGame={async () => {}}
          onAddRecommendation={async () => {}}
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/Hoje você já registrou 1,5 h/i)).toBeInTheDocument();
    expect(screen.getByText("Sessão de hoje")).toBeInTheDocument();
    expect(screen.getByText("Sessão de ontem")).toBeInTheDocument();
    expect(screen.getByText("Recomendado para você")).toBeInTheDocument();
    expect(screen.getByTestId("home-rank-card")).toBeInTheDocument();
    expect(
      screen.getAllByText("Clair Obscur: Expedition 33").length
    ).toBeGreaterThan(0);
  });

  test("permite alternar abas da central tática (Ritmo, DNA Gamer, Diário) e inspecionar níveis", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <HomePage
          player={mockPlayerProfile}
          shelf={mockShelfEntries}
          analytics={mockAnalytics}
          friends={mockFriends}
          onRegisterSession={async () => {}}
          onStartGame={async () => {}}
          onAddRecommendation={async () => {}}
        />
      </MemoryRouter>
    );

    expect(screen.getByTestId("home-rhythm-bars")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /DNA Gamer/i }));
    expect(screen.getByText("Gêneros em destaque")).toBeInTheDocument();
    expect(screen.getByText("Metroidvania")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Diário/i }));
    expect(screen.getByText("Últimos registros de sessão")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("home-rank-card"));
    expect(screen.getByTestId("profile-rank-modal")).toBeInTheDocument();
  });

  test("permite alternar abas da estante interativa, sortear da fila e filtrar comunidade por Hoje", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <HomePage
          player={mockPlayerProfile}
          shelf={mockShelfEntries}
          analytics={mockAnalytics}
          friends={mockFriends}
          onRegisterSession={async () => {}}
          onStartGame={async () => {}}
          onAddRecommendation={async () => {}}
        />
      </MemoryRouter>
    );

    // Roleta do backlog com 1 item em Quero Jogar destaca imediatamente Elden Ring
    fireEvent.click(screen.getByTestId("backlog-roulette-btn"));
    expect(screen.getByTestId("backlog-roulette-result")).toBeInTheDocument();
    expect(
      screen.getByText(/Sorteado para sua próxima sessão/i)
    ).toBeInTheDocument();

    // Trocar aba da vitrine para Zerados
    fireEvent.click(screen.getByRole("tab", { name: /Zerados/i }));
    expect(screen.getAllByText("Hollow Knight").length).toBeGreaterThan(0);

    // Filtrar comunidade para amigos que jogaram hoje
    fireEvent.click(screen.getByRole("button", { name: /Hoje \(1\)/i }));
    expect(screen.getByText("Lucas Andrade")).toBeInTheDocument();
    expect(screen.queryByText("Beatriz Costa")).not.toBeInTheDocument();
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
          onAddRecommendation={async () => {}}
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
});
