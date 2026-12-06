import { describe, expect, test } from "bun:test";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { HomePage } from "../../src/features/home/HomePage";
import {
  mockAnalytics,
  mockFriends,
  mockPlayerProfile,
  mockShelfEntries,
} from "../../src/shared/api/mockData";

describe("HomePage (/)", () => {
  test("exibe saudação ativa com horas de hoje, sessões, recomendação e seção Jogando", () => {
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
    expect(screen.getAllByText("Clair Obscur: Expedition 33").length).toBeGreaterThan(0);
  });

  test("exibe estado vazio (community_invite_card) quando ?visao=novo está ativo", () => {
    render(
      <MemoryRouter initialEntries={["/?visao=novo"]}>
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

    expect(screen.getByText(/sua estante está vazia/i)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Cadastrar meu primeiro jogo" })
    ).toHaveAttribute("href", "/catalogo");
    expect(
      screen.getByRole("link", { name: "Conhecer a comunidade" })
    ).toHaveAttribute("href", "/perfil?aba=amigos");
  });
});
