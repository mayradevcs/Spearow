import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { ProfilePage } from "../../src/features/profile/ProfilePage";
import type { UpdateProfilePayload } from "../../src/features/profile/components/ProfileHeaderCard";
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
    fireEvent.change(screen.getByLabelText("Título de jogador"), {
      target: { value: "Exploradora de RPGs" },
    });
    fireEvent.change(screen.getByLabelText("Descrição"), {
      target: { value: "Zerando RPGs clássicos sem pressa." },
    });
    fireEvent.change(screen.getByLabelText("Plataforma"), {
      target: { value: "Switch" },
    });
    fireEvent.change(screen.getByLabelText("URL da foto de perfil"), {
      target: { value: "https://example.com/avatar.png" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Cyber Grid/i }));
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
      bannerStyle: "cyber-grid",
    });

    expect(
      await screen.findByText(/Perfil atualizado com sucesso!/i)
    ).toBeInTheDocument();
  });

  test("perfil não exibe aba Jogando & Fila e direciona atalhos para a Estante", () => {
    const { container } = renderProfile("/perfil");

    expect(
      screen.queryByRole("button", { name: /Jogando & Fila/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /1 jogando/i })
    ).toHaveAttribute("href", "/estante/jogando-agora");
    expect(
      screen.getByRole("link", { name: /1 concluída/i })
    ).toHaveAttribute("href", "/estante?status=zerado");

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

  test("visão geral do perfil exibe vitrine compacta Últimas Campanhas Zeradas (máx. 4 runs) com link para /estante?status=zerado", () => {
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
    ];

    const { container } = render(
      <MemoryRouter initialEntries={["/perfil"]}>
        <ProfilePage
          player={mockPlayerProfile}
          shelf={multiCompletedShelf}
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

    const showcase = screen.getByTestId("bento-recent-completed");
    expect(showcase).toHaveTextContent("Últimas Campanhas Zeradas");
    expect(showcase).toHaveTextContent("Resident Evil 4");
    expect(showcase).toHaveTextContent("Hollow Knight");
    expect(showcase).toHaveTextContent("PS2");
    expect(showcase).toHaveTextContent("PC");
    expect(showcase).toHaveTextContent("Platina");
    expect(showcase).toHaveTextContent("História");

    const link = within(showcase).getByRole("link", {
      name: /Ver todas na Estante/i,
    });
    expect(link).toHaveAttribute("href", "/estante?status=zerado");
    expect(container.textContent).not.toMatch(/%/);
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
    expect(levelCard).toHaveTextContent("7.840 XP");
    expect(levelCard).toHaveTextContent("Próx: Platinador");
    expect(levelCard.className).not.toContain("border");
    expect(levelCard.className).not.toContain("bg-[#06070A]");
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
    expect(bentoLevel).toHaveTextContent("[ NÍVEL // SOBRE A PATENTE ]");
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
    expect(noobRow.textContent).toContain("Zeradas:0–4");
    expect(noobRow.textContent).toContain("Gêneros:—");
    expect(noobRow.textContent).toContain("Plataformas:—");
    expect(noobRow.textContent).toContain("Platinas:—");

    const fearowRow = screen.getByTestId("rank-tier-row-11");
    expect(fearowRow.textContent).toContain("Zeradas:300");
    expect(fearowRow.textContent).toContain("Gêneros:12");
    expect(fearowRow.textContent).toContain("Plataformas:6");
    expect(fearowRow.textContent).toContain("Platinas:30");

    fireEvent.click(screen.getByLabelText("Fechar janela de níveis"));
    await waitFor(() => {
      expect(screen.queryByTestId("profile-rank-modal")).not.toBeInTheDocument();
    });
  }, 15000);
});
