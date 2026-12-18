import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { ProfilePage } from "../../src/features/profile/ProfilePage";
import type { UpdateProfilePayload } from "../../src/features/profile/components/ProfileEditModal";
import type {
  PlayerProfileDto,
  PlayerProgressionSummary,
  ShelfEntryDto,
} from "../../src/shared/api/types";
import {
  mockAnalytics,
  mockFriends,
  mockPlayerProfile,
  mockShelfEntries,
} from "../fixtures/mockData";

function renderProfile(
  initialEntry: string,
  onUpdateProfile: (payload: UpdateProfilePayload) => Promise<void> = async () => {},
  extraProps: {
    player?: PlayerProfileDto;
    progression?: PlayerProgressionSummary | null;
    onDeleteAccount?: () => Promise<void>;
  } = {}
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ProfilePage
        player={extraProps.player ?? mockPlayerProfile}
        shelf={mockShelfEntries}
        analytics={mockAnalytics}
        friends={mockFriends}
        progression={extraProps.progression}
        onUpdateProfile={onUpdateProfile}
        onDeleteAccount={extraProps.onDeleteAccount}
        onToggleFriend={async () => {}}
        onStartGame={async () => {}}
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
    expect(screen.getByTestId("profile-primary-platform-badge")).toHaveTextContent("PC");
    expect(screen.getByTestId("favorite-platform-card")).toHaveTextContent("PLATAFORMA FAVORITA");
    expect(screen.getByTestId("favorite-platform-card")).toHaveTextContent("PC");
    expect(screen.getByTestId("bento-friends")).toHaveTextContent("Amigos (1)");
    expect(screen.queryByTestId("profile-ambient-glow")).not.toBeInTheDocument();

    // Bento Grid: Arquétipos no lugar de Jogando Agora + vitrine de Quero Jogar e Zerados
    expect(screen.queryByTestId("bento-playing-now")).not.toBeInTheDocument();
    expect(screen.getByTestId("bento-archetypes")).toBeInTheDocument();
    expect(screen.getByTestId("bento-telemetry")).toBeInTheDocument();
    expect(screen.getByTestId("activity-matrix")).toBeInTheDocument();
    expect(screen.getByTestId("bento-shelf-highlights")).toBeInTheDocument();
    expect(screen.getByTestId("bento-recent-sessions")).toBeInTheDocument();
    expect(
      screen.getByTestId("recent-sessions-two-weeks-metric")
    ).toHaveTextContent(/nas últimas 2 semanas/i);
    expect(within(screen.getByTestId("bento-shelf-highlights")).getAllByText("Elden Ring").length).toBeGreaterThan(0);
    expect(within(screen.getByTestId("bento-recent-completed")).getByText("Hollow Knight")).toBeInTheDocument();

    // Sem contadores quebrados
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
    fireEvent.change(screen.getByLabelText("Título de jogador"), {
      target: { value: "Exploradora de RPGs" },
    });
    fireEvent.change(screen.getByLabelText("Descrição"), {
      target: { value: "Zerando RPGs clássicos sem pressa." },
    });
    fireEvent.change(screen.getByLabelText("Plataforma principal"), {
      target: { value: "Switch" },
    });
    fireEvent.change(screen.getByLabelText("URL da foto de perfil"), {
      target: { value: "https://example.com/avatar.png" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Âmbar/i }));

    expect(screen.getByTestId("profile-editor-preview")).toHaveTextContent(
      "Mayra HUD"
    );
    expect(screen.getByTestId("profile-editor-preview")).toHaveTextContent(
      "Exploradora de RPGs"
    );

    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => {
      expect(submitted).toHaveLength(1);
    });

    expect(submitted[0]).toEqual({
      displayName: "Mayra HUD",
      bio: "Zerando RPGs clássicos sem pressa.",
      favoritePlatform: "Switch",
      avatarColor: "amber",
      avatarUrl: "https://example.com/avatar.png",
      isPublicProfile: true,
      gamerTitle: "Exploradora de RPGs",
      ownedPlatforms: [],
    });

    expect(
      await screen.findByText(/Perfil atualizado com sucesso!/i)
    ).toBeInTheDocument();
  });

  test("perfil não exibe aba Jogando & Fila nem aba Amigos", () => {
    const { container } = renderProfile("/perfil");

    expect(
      screen.queryByRole("button", { name: /Jogando & Fila/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Amigos/i })
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("bento-friends")).toBeInTheDocument();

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

  test("caixa de Amigos no perfil exibe quantidade, avatares com iniciais, atividade abaixo do nome e descobrir comunidade", () => {
    renderProfile("/perfil");

    const friendsBox = screen.getByTestId("bento-friends");
    expect(friendsBox).toHaveTextContent("Amigos (1)");
    expect(within(friendsBox).getByText("LA")).toBeInTheDocument();
    expect(within(friendsBox).getByText("Elden Ring")).toBeInTheDocument();
    expect(within(friendsBox).getAllByRole("button", { name: "Amigo" }).length).toBeGreaterThan(0);

    fireEvent.click(within(friendsBox).getByRole("button", { name: /Descobrir/i }));
    expect(within(friendsBox).getByText("Descobrir na comunidade")).toBeInTheDocument();
    expect(within(friendsBox).getByText("BC")).toBeInTheDocument();
    expect(within(friendsBox).getByText("Hollow Knight")).toBeInTheDocument();
    expect(within(friendsBox).getAllByRole("button", { name: "Adicionar" }).length).toBeGreaterThan(0);

    expect(friendsBox.textContent).not.toMatch(/%/);
  });

  test("visão geral do perfil exibe Diário de Campanhas Zeradas agrupado por ano com múltiplas runs, SEM DATA // ARQUIVO e link para /estante?status=zerado", () => {
    const multiCompletedShelf: ShelfEntryDto[] = [
      ...mockShelfEntries,
      {
        ...mockShelfEntries[2]!,
        id: "0193748a-2000-7000-8000-000000000088",
        gameId: "0193748a-1000-7000-8000-000000000088",
        title: "Resident Evil 4",
        developer: "Capcom",
        platform: "PC",
        playedPlatform: "PC",
        status: "finalizados",
        totalMinutes: 1400,
        sessionCount: 0,
        logs: [],
        lastNote: null,
        lastCheckpointNote: null,
        replayCount: 1,
        runs: [
          {
            id: "run-re4-ps2",
            platform: "PS2",
            status: "finalizados",
            completionTier: "MainStory",
            completedYear: 2011,
            isReplay: false,
          },
          {
            id: "run-re4-pc",
            platform: "PC",
            status: "finalizados",
            completionTier: "Platinum",
            completedYear: 2021,
            isReplay: true,
          },
        ],
      },
      {
        ...mockShelfEntries[2]!,
        id: "0193748a-2000-7000-8000-000000000099",
        gameId: "0193748a-1000-7000-8000-000000000099",
        title: "Chrono Trigger",
        developer: "Square",
        platform: "SNES",
        playedPlatform: "SNES",
        status: "finalizados",
        completionYear: null,
        completion: null,
        runs: [
          {
            id: "run-ct-snes",
            platform: "SNES",
            status: "finalizados",
            completionTier: "Explorer",
            completedYear: null,
            isReplay: false,
          },
        ],
      },
    ];

    render(
      <MemoryRouter initialEntries={["/perfil"]}>
        <ProfilePage
          player={mockPlayerProfile}
          shelf={multiCompletedShelf}
          analytics={mockAnalytics}
          friends={mockFriends}
          onUpdateProfile={async () => {}}
          onToggleFriend={async () => {}}
          onStartGame={async () => {}}
          onCompleteGame={async () => {}}
          onMoveStatus={async () => {}}
        />
      </MemoryRouter>
    );

    const diary = screen.getByTestId("bento-recent-completed");
    expect(diary).toHaveTextContent("Diário de Campanhas (4)");
    expect(
      within(diary).getByTestId("diary-year-group-2026")
    ).toHaveTextContent("Hollow Knight");
    expect(
      within(diary).getByTestId("diary-year-group-2021")
    ).toHaveTextContent("Resident Evil 4");
    expect(
      within(diary).getByTestId("diary-year-group-2011")
    ).toHaveTextContent("Resident Evil 4");
    expect(
      within(diary).getByTestId("diary-year-group-sem-data")
    ).toHaveTextContent("Chrono Trigger");

    const link = within(diary).getByRole("link", {
      name: /Estante/i,
    });
    expect(link).toHaveAttribute("href", "/estante?status=zerado");

    // Abre o Modal Diário Completo pelo rodapé do card
    fireEvent.click(
      within(diary).getByRole("button", {
        name: /Abrir diário completo \(4 zerados\)/i,
      })
    );
    const modal = screen.getByTestId("completed-diary-modal");
    expect(modal).toHaveTextContent("Diário de Jogos Zerados");
    expect(within(modal).getByTestId("diary-modal-counter")).toHaveTextContent(
      "4 campanhas"
    );

    // Filtrar por 2021 via menu suspenso
    const yearSelect = within(modal).getByLabelText(
      "Filtrar diário completo por ano"
    );
    fireEvent.change(yearSelect, { target: { value: "2021" } });
    expect(within(modal).getByTestId("diary-modal-counter")).toHaveTextContent(
      "1 campanha em 2021"
    );
    expect(
      within(modal).getByTestId("diary-modal-group-2021")
    ).toHaveTextContent("Resident Evil 4");
    expect(
      within(modal).queryByTestId("diary-modal-group-2011")
    ).not.toBeInTheDocument();

    // Voltar para Todos
    fireEvent.change(yearSelect, { target: { value: "todos" } });
    expect(
      within(modal).getByTestId("diary-modal-group-2011")
    ).toHaveTextContent("PS2");
    expect(
      within(modal).getByTestId("diary-modal-group-sem-data")
    ).toHaveTextContent("SEM DATA // ARQUIVO");

    // Fechar com Esc
    fireEvent.keyDown(modal, { key: "Escape" });
    expect(
      screen.queryByTestId("completed-diary-modal")
    ).not.toBeInTheDocument();
  });

  test("timeline de Sessões recentes exibe soma das últimas 2 semanas e faz fallback para as últimas 3 sessões históricas quando 0h", async () => {
    const oldOnlyAnalytics = {
      ...mockAnalytics,
      todayDate: "2026-12-16",
      recentSessions: [
        {
          id: "old-1",
          shelfEntryId: mockShelfEntries[0]!.id,
          gameTitle: "Clair Obscur: Expedition 33",
          platform: "PC",
          percentageReached: 0,
          minutesPlayed: 180,
          note: "Sessão antiga 1",
          sessionDate: "2026-10-01",
        },
        {
          id: "old-2",
          shelfEntryId: mockShelfEntries[1]!.id,
          gameTitle: "Elden Ring",
          platform: "PS5",
          percentageReached: 0,
          minutesPlayed: 90,
          note: "Sessão antiga 2",
          sessionDate: "2026-09-20",
        },
        {
          id: "old-3",
          shelfEntryId: mockShelfEntries[2]!.id,
          gameTitle: "Hollow Knight",
          platform: "Switch",
          percentageReached: 0,
          minutesPlayed: 60,
          note: "Sessão antiga 3",
          sessionDate: "2026-09-10",
        },
        {
          id: "old-4",
          shelfEntryId: mockShelfEntries[2]!.id,
          gameTitle: "Hollow Knight",
          platform: "Switch",
          percentageReached: 0,
          minutesPlayed: 45,
          note: "Sessão antiga 4 (fora do top 3)",
          sessionDate: "2026-08-01",
        },
      ],
    };

    render(
      <MemoryRouter initialEntries={["/perfil"]}>
        <ProfilePage
          player={mockPlayerProfile}
          shelf={mockShelfEntries}
          analytics={oldOnlyAnalytics}
          friends={mockFriends}
          onUpdateProfile={async () => {}}
          onToggleFriend={async () => {}}
          onStartGame={async () => {}}
          onCompleteGame={async () => {}}
          onMoveStatus={async () => {}}
        />
      </MemoryRouter>
    );

    const timeline = screen.getByTestId("bento-recent-sessions");
    expect(
      within(timeline).getByTestId("recent-sessions-two-weeks-metric")
    ).toHaveTextContent("0h nas últimas 2 semanas");
    expect(timeline).toHaveTextContent("Sessão antiga 1");
    expect(timeline).toHaveTextContent("Sessão antiga 2");
    expect(timeline).toHaveTextContent("Sessão antiga 3");
    expect(timeline).not.toHaveTextContent("Sessão antiga 4 (fora do top 3)");

    fireEvent.click(
      within(timeline).getByRole("button", {
        name: /Clair Obscur: Expedition 33/i,
      })
    );
    expect(await screen.findByTestId("campaign-drawer")).toBeInTheDocument();
  });

  test("expande Configurações da conta com datas privadas e exige 2 alertas seguidos para excluir tudo", async () => {
    let deleteCount = 0;
    renderProfile("/perfil", async () => {}, {
      onDeleteAccount: async () => {
        deleteCount += 1;
      },
    });

    fireEvent.click(screen.getByRole("button", { name: "Editar perfil" }));

    expect(screen.queryByTestId("account-created-at")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Excluir minha conta" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Configurações da conta/i }));

    expect(screen.getByText(/Visível apenas para você/i)).toBeInTheDocument();
    expect(screen.getByTestId("account-created-at")).toHaveTextContent(/\d{2}\/\d{2}\/\d{4}/);
    expect(screen.getByTestId("account-last-login")).toHaveTextContent(/\d{2}\/\d{2}\/\d{4}/);

    fireEvent.click(screen.getByRole("button", { name: "Excluir minha conta" }));
    expect(screen.getByText(/ALERTA 1 DE 2/i)).toBeInTheDocument();
    expect(screen.getByText(/Esta ação apaga TUDO e não tem reversão\./i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Continuar para confirmação final" }));
    expect(screen.getByText(/ALERTA 2 DE 2/i)).toBeInTheDocument();

    const confirmBtn = screen.getByRole("button", {
      name: "Sim, apagar tudo permanentemente",
    });
    expect(confirmBtn).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Confirme seu username para excluir"), {
      target: { value: "mayra" },
    });
    expect(confirmBtn).not.toBeDisabled();

    fireEvent.click(confirmBtn);
    await waitFor(() => {
      expect(deleteCount).toBe(1);
    });
  });

  test("exibe badge de nível, nível atual e linha de XP no Gamer Card e abre caixa com todos os 11 níveis, badges, requisitos e resumos", async () => {
    const progression: PlayerProgressionSummary = {
      rankTier: 5,
      maxRankTier: 11,
      rankTitle: "Parte do Sofá",
      nextRankTitle: "Platinador",
      totalXp: 7840,
      totalCompletedRuns: 52,
      totalUniqueCompletedGames: 48,
      totalReplays: 4,
      distinctGenres: 5,
      distinctPlatforms: 3,
      totalPlatinums: 2,
      nextRank: {
        requiredRuns: 75,
        requiredGenres: 6,
        requiredPlatforms: 3,
        requiredPlatinums: 3,
      },
    };

    renderProfile("/perfil", async () => {}, {
      progression,
    });

    const levelCard = screen.getByTestId("profile-level-card");
    expect(levelCard.tagName).toBe("DIV");
    expect(levelCard).toHaveTextContent("NÍVEL 5/11");
    expect(levelCard).toHaveTextContent("Parte do Sofá");
    expect(levelCard).not.toHaveTextContent(/próx/i);
    expect(levelCard.textContent).not.toMatch(/%/);
    expect(screen.getByTestId("profile-level-badge").className).not.toContain(
      "group-hover"
    );
    expect(screen.getByTestId("profile-level-badge")).toHaveAttribute(
      "alt",
      "Badge nível Parte do Sofá"
    );
    expect(screen.getByTestId("profile-xp-bar")).toBeInTheDocument();
    expect(screen.getByTestId("profile-xp-bar-fill")).toBeInTheDocument();

    // Caixa na Visão geral falando sobre o nível atual
    const bentoLevel = screen.getByTestId("bento-level-overview");
    expect(bentoLevel).toHaveTextContent("Sobre a Patente");
    expect(bentoLevel).toHaveTextContent("Parte do Sofá");
    expect(bentoLevel).toHaveTextContent(
      "Já deixou o molde do corpo marcado jogando horas seguidas."
    );
    expect(bentoLevel).toHaveTextContent("52/75");
    expect(bentoLevel).toHaveTextContent("5/6");
    expect(bentoLevel).toHaveTextContent("3/3");
    expect(bentoLevel).toHaveTextContent("2/3");

    // Abrir modal ao clicar na caixa de nível da Visão geral
    fireEvent.click(screen.getByTestId("bento-level-trigger"));

    const modal = await screen.findByTestId("profile-rank-modal");
    expect(modal).toHaveTextContent("Níveis & Badges do Spearow");
    expect(modal).toHaveTextContent("SEU NÍVEL ATUAL · [5/11]");
    expect(modal).toHaveTextContent("Atual");

    // Verifica todos os 11 níveis, badges e resumos
    const expectedRanks = [
      { tier: 1, title: "Noob", summary: "Acabou de entrar no lobby." },
      { tier: 2, title: "Casual", summary: "Primeiras cinco campanhas fechadas na estante." },
      { tier: 3, title: "Tryhard", summary: "Começou a levar a fila de campanhas a sério." },
      { tier: 4, title: "Cria de Lan House", summary: "Bagagem real de vários gêneros, plataformas e o primeiro 100%." },
      { tier: 5, title: "Parte do Sofá", summary: "Já deixou o molde do corpo marcado jogando horas seguidas." },
      { tier: 6, title: "Platinador", summary: "Não se contenta em ver só os créditos finais." },
      { tier: 7, title: "Anti-Backlog", summary: "Zerou tanta coisa na vida que não existe mais fila acumulada." },
      { tier: 8, title: "Chad Gamer", summary: "Repertório de respeito em múltiplas gerações e gêneros." },
      { tier: 9, title: "Viciado", summary: "Já perdeu a conta de quantos controles gastou zerando campanha." },
      { tier: 10, title: "Sem Família", summary: "Patamar que assusta qualquer ser humano com vida social fora de casa." },
      { tier: 11, title: "Fearow", summary: "Evolução máxima do Spearow: o topo absoluto do sistema." },
    ];

    for (const rank of expectedRanks) {
      const row = screen.getByTestId(`rank-tier-row-${rank.tier}`);
      expect(row.textContent).toContain(rank.title);
      expect(row.textContent).toContain(rank.summary);
      expect(
        within(row).getByAltText(`Badge ${rank.title}`)
      ).toBeInTheDocument();
    }

    // Requisitos específicos da tabela
    const noobRow = screen.getByTestId("rank-tier-row-1");
    expect(noobRow.textContent).toContain("Zerados:0–4");
    expect(noobRow.textContent).toContain("Gêneros:—");
    expect(noobRow.textContent).toContain("Plataformas:—");
    expect(noobRow.textContent).toContain("Platinas:—");

    const fearowRow = screen.getByTestId("rank-tier-row-11");
    expect(fearowRow.textContent).toContain("Zerados:300");
    expect(fearowRow.textContent).toContain("Gêneros:12");
    expect(fearowRow.textContent).toContain("Plataformas:6");
    expect(fearowRow.textContent).toContain("Platinas:30");

    fireEvent.click(screen.getByLabelText("Fechar janela de níveis"));
    await waitFor(() => {
      expect(screen.queryByTestId("profile-rank-modal")).not.toBeInTheDocument();
    });
  }, 15000);

  test("exibe arquétipo principal, até 2 secundários com tooltip de Reason e estado Em Calibração no Gamer Card", () => {
    const playerWithArchetypes: PlayerProfileDto = {
      ...mockPlayerProfile,
      archetypes: {
        primary: {
          code: "sadico",
          label: "Sádico",
          rarity: "epico",
          rarityLabel: "Épico",
          score: 15,
          reason: "3 de 10 zeradas (30%) foram em Soulslikes.",
          exampleGames: [
            {
              gameId: "game-bb",
              title: "Bloodborne",
              coverUrl: null,
              status: "finalizados",
            },
            {
              gameId: "game-ds3",
              title: "Dark Souls III",
              coverUrl: null,
              status: "jogando-agora",
            },
          ],
        },
        secondary: [
          {
            code: "nostalgico",
            label: "Nostálgico",
            rarity: "raro",
            rarityLabel: "Raro",
            score: 10,
            reason: "3 de 10 zeradas (30%) são replays de campanhas.",
          },
          {
            code: "retro",
            label: "Retrô",
            rarity: "incomum",
            rarityLabel: "Incomum",
            score: 5,
            reason: "6 de 10 zeradas (60%) foram em plataformas clássicas.",
          },
        ],
        isCalibrating: false,
        completedRunsCount: 10,
        minimumCompletedRunsRequired: 8,
      },
    };

    const { rerender } = render(
      <MemoryRouter initialEntries={["/perfil"]}>
        <ProfilePage
          player={playerWithArchetypes}
          shelf={mockShelfEntries}
          analytics={mockAnalytics}
          friends={mockFriends}
          onUpdateProfile={async () => {}}
          onToggleFriend={async () => {}}
          onStartGame={async () => {}}
          onCompleteGame={async () => {}}
          onMoveStatus={async () => {}}
        />
      </MemoryRouter>
    );

    const primaryBadge = screen.getByTestId("profile-archetype-primary");
    expect(primaryBadge).toHaveTextContent("ARQUÉTIPO: Sádico");
    expect(primaryBadge).toHaveAttribute(
      "title",
      "3 de 10 zeradas (30%) foram em Soulslikes."
    );
    // Tag compacta fica na mesma linha do displayName
    expect(
      within(primaryBadge.parentElement as HTMLElement).getByRole("heading", {
        name: "Mayra Silva",
      })
    ).toBeInTheDocument();

    const archetypesBlock = screen.getByTestId("bento-archetypes");
    expect(within(archetypesBlock).getByTestId("bento-archetype-primary")).toHaveTextContent("Sádico");
    expect(within(archetypesBlock).getByTestId("bento-archetype-primary")).toHaveTextContent("Épico");
    expect(within(archetypesBlock).getByTestId("bento-archetype-primary")).not.toHaveTextContent("Principal");
    expect(within(archetypesBlock).getByTestId("bento-archetype-primary")).toHaveTextContent(
      "3 de 10 zeradas (30%) foram em Soulslikes."
    );
    const examplesBlock = within(archetypesBlock).getByTestId(
      "bento-archetype-examples"
    );
    expect(examplesBlock).toHaveTextContent("Bloodborne");
    expect(examplesBlock).toHaveTextContent("Zerado");
    expect(examplesBlock).toHaveTextContent("Dark Souls III");
    expect(examplesBlock).toHaveTextContent("Jogando Agora");

    const secondaryChips = within(archetypesBlock).getAllByTestId("profile-archetype-secondary");
    expect(secondaryChips).toHaveLength(2);
    expect(secondaryChips[0]).toHaveTextContent("Nostálgico");
    expect(secondaryChips[0]).toHaveTextContent("Raro");
    expect(secondaryChips[0]).toHaveTextContent(
      "3 de 10 zeradas (30%) são replays de campanhas."
    );
    expect(secondaryChips[1]).toHaveTextContent("Retrô");
    expect(secondaryChips[1]).toHaveTextContent("Incomum");
    expect(secondaryChips[1]).toHaveTextContent(
      "6 de 10 zeradas (60%) foram em plataformas clássicas."
    );

    const calibratingPlayer: PlayerProfileDto = {
      ...mockPlayerProfile,
      archetypes: {
        primary: null,
        secondary: [],
        isCalibrating: true,
        completedRunsCount: 3,
        minimumCompletedRunsRequired: 8,
      },
    };

    rerender(
      <MemoryRouter initialEntries={["/perfil"]}>
        <ProfilePage
          player={calibratingPlayer}
          shelf={mockShelfEntries}
          analytics={mockAnalytics}
          friends={mockFriends}
          onUpdateProfile={async () => {}}
          onToggleFriend={async () => {}}
          onStartGame={async () => {}}
          onCompleteGame={async () => {}}
          onMoveStatus={async () => {}}
        />
      </MemoryRouter>
    );

    expect(screen.getByTestId("profile-archetype-calibrating")).toHaveTextContent(
      "Em Calibração (3/8)"
    );
    expect(screen.getByTestId("bento-archetypes-empty")).toHaveTextContent(
      "Zere pelo menos 8 campanhas para revelar seu arquétipo principal."
    );
  });
});
