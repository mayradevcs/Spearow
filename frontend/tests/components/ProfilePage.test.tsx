import { describe, expect, test } from "bun:test";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ProfilePage } from "../../src/features/profile/ProfilePage";
import {
  mockAnalytics,
  mockFriends,
  mockPlayerProfile,
  mockShelfEntries,
} from "../../src/shared/api/mockData";

describe("ProfilePage (/perfil)", () => {
  test("renderiza cabeçalho do perfil, cards de resumo e aba Visão geral por padrão", () => {
    render(
      <MemoryRouter initialEntries={["/perfil"]}>
        <ProfilePage
          player={mockPlayerProfile}
          shelf={mockShelfEntries}
          analytics={mockAnalytics}
          friends={mockFriends}
          onUpdateProfile={async () => {}}
          onToggleFriend={async () => {}}
          onStartGame={async () => {}}
          onRegisterSession={async () => {}}
          onCompleteGame={async () => {}}
          onMoveStatus={async () => {}}
        />
      </MemoryRouter>
    );

    expect(screen.getByText("Mayra Silva")).toBeInTheDocument();
    expect(screen.getByText("@mayra")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Editar perfil" })).toBeInTheDocument();
  });

  test("renderiza aba Amigos com conectados e descoberta quando ?aba=amigos", () => {
    render(
      <MemoryRouter initialEntries={["/perfil?aba=amigos"]}>
        <ProfilePage
          player={mockPlayerProfile}
          shelf={mockShelfEntries}
          analytics={mockAnalytics}
          friends={mockFriends}
          onUpdateProfile={async () => {}}
          onToggleFriend={async () => {}}
          onStartGame={async () => {}}
          onRegisterSession={async () => {}}
          onCompleteGame={async () => {}}
          onMoveStatus={async () => {}}
        />
      </MemoryRouter>
    );

    expect(screen.getByText("Descobrir na comunidade")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Amigo" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Adicionar" }).length).toBeGreaterThan(0);
  });
});
