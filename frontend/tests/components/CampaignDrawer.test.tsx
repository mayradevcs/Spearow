import { useEffect } from "react";
import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { QueryProvider } from "../../src/app/QueryProvider";
import { AuthProvider, useAuth } from "../../src/app/AuthContext";
import { ProfilePage } from "../../src/features/profile/ProfilePage";
import { ShelfPage } from "../../src/features/shelf";
import type { FetchLike } from "../../src/shared/api/apiClient";
import type {
  GameSessionItemDto,
  ShelfEntryDto,
} from "../../src/shared/api/types";
import {
  mockAnalytics,
  mockFriends,
  mockPlayerProfile,
  mockShelfEntries,
} from "../fixtures/mockData";

function AuthSessionHydrator() {
  const { setSession } = useAuth();
  useEffect(() => {
    setSession("fake-jwt-token", {
      id: mockPlayerProfile.id,
      displayName: mockPlayerProfile.displayName,
      username: mockPlayerProfile.username,
      avatarColor: mockPlayerProfile.avatarColor,
    });
  }, [setSession]);
  return null;
}

describe("CampaignDrawer (Gaveta de Save Slots)", () => {
  test("na estante (grid e lista), abre a gaveta ao clicar na capa, exibe save slots em ordem cronológica e mantém SLOT #01 ao inverter ordem", async () => {
    const targetEntry = mockShelfEntries[0]!;
    const sessions: GameSessionItemDto[] = [
      {
        id: "sess-1",
        gameId: targetEntry.gameId,
        durationMinutes: 60,
        playedAt: "2026-11-20T20:00:00Z",
        checkpointNote: "Comecei, tutorial bem lento",
      },
      {
        id: "sess-2",
        gameId: targetEntry.gameId,
        durationMinutes: 90,
        playedAt: "2026-11-24T20:00:00Z",
        checkpointNote: "Ato II — combate por turnos incrível.",
      },
      {
        id: "sess-3",
        gameId: targetEntry.gameId,
        durationMinutes: 120,
        playedAt: "2026-11-28T20:00:00Z",
        checkpointNote: "Zerei no hard, final absurdo",
      },
    ];

    const requestedUrls: string[] = [];
    const mockFetch: FetchLike = async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      requestedUrls.push(url);

      if (url.endsWith("/api/shelf")) {
        return new Response(JSON.stringify(mockShelfEntries), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      if (url.endsWith(`/api/shelf/${targetEntry.gameId}/sessions`)) {
        return new Response(
          JSON.stringify({
            gameId: targetEntry.gameId,
            title: targetEntry.title,
            coverUrl: targetEntry.coverUrl,
            platform: targetEntry.platform,
            status: 1,
            lastCheckpointNote: "Zerei no hard, final absurdo",
            totalMinutes: 270,
            sessionCount: 3,
            sessions,
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      }

      return new Response("Not Found", { status: 404 });
    };

    render(
      <QueryProvider>
        <AuthProvider disableAutoRefresh fetchImpl={mockFetch}>
          <AuthSessionHydrator />
          <MemoryRouter initialEntries={["/estante/jogando-agora"]}>
            <Routes>
              <Route path="/estante/:statusSlug" element={<ShelfPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    const coverBtn = await screen.findByRole("button", {
      name: `Ver save slots de ${targetEntry.title}`,
    });
    fireEvent.click(coverBtn);

    const drawer = await screen.findByTestId("campaign-drawer");
    expect(drawer).toBeInTheDocument();
    expect(screen.getByTestId("drawer-ambient-glow")).toHaveClass("blur-3xl");

    expect(
      await within(drawer).findByText(/Comecei, tutorial bem lento/)
    ).toBeInTheDocument();
    expect(
      within(drawer).getByText(/Ato II — combate por turnos incrível\./)
    ).toBeInTheDocument();
    expect(
      within(drawer).getByText(/Zerei no hard, final absurdo/)
    ).toBeInTheDocument();

    // Ordem cronológica: SLOT #01 é o primeiro item
    const slotItems = within(drawer).getAllByTestId(/^save-slot-/);
    expect(slotItems).toHaveLength(3);
    expect(slotItems[0]).toHaveTextContent("SLOT #01");
    expect(slotItems[0]).toHaveTextContent("DIA 1");
    expect(slotItems[2]).toHaveTextContent("SLOT #03");
    expect(slotItems[2]).toHaveTextContent("ÚLTIMO SAVE");

    // Inverte a ordem -> SLOT #03 vem primeiro, mas SLOT #01 continua sendo o Dia 1
    fireEvent.click(
      within(drawer).getByRole("button", { name: /Dia 1 → Atual/i })
    );
    const reversedItems = within(drawer).getAllByTestId(/^save-slot-/);
    expect(reversedItems[0]).toHaveTextContent("SLOT #03");
    expect(reversedItems[2]).toHaveTextContent("SLOT #01");

    // Sem notas, estrelas ou porcentagens
    expect(drawer.textContent).not.toMatch(/%/);
    expect(drawer.textContent).not.toMatch(/estrelas|avaliação|cronômetro/i);
    expect(
      requestedUrls.some((u) =>
        u.endsWith(`/api/shelf/${targetEntry.gameId}/sessions`)
      )
    ).toBe(true);

    // Fecha e testa também no modo lista
    fireEvent.click(
      within(drawer).getByRole("button", {
        name: "Fechar gaveta de save slots",
      })
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Visualização em lista" })
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: `Ver save slots de ${targetEntry.title}`,
      })
    );
    expect(await screen.findByTestId("campaign-drawer")).toBeInTheDocument();
  });

  test("permite editar e apagar um save slot inline, respeitando 140 caracteres e atualizando o card da estante", async () => {
    const targetEntry = mockShelfEntries[0]!;
    let serverShelf: ShelfEntryDto[] = [{ ...targetEntry }];
    let serverSessions: GameSessionItemDto[] = [
      {
        id: "sess-1",
        gameId: targetEntry.gameId,
        durationMinutes: 60,
        playedAt: "2026-11-20T20:00:00Z",
        checkpointNote: "Checkpoint inicial",
      },
      {
        id: "sess-2",
        gameId: targetEntry.gameId,
        durationMinutes: 90,
        playedAt: "2026-11-28T20:00:00Z",
        checkpointNote: "Ato II — combate por turnos incrível.",
      },
    ];
    const putPayloads: Array<{
      durationMinutes: number;
      checkpointNote: string | null;
      playedAt?: string;
    }> = [];

    const mockFetch: FetchLike = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url.endsWith("/api/shelf") && (!init?.method || init.method === "GET")) {
        return new Response(JSON.stringify(serverShelf), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      if (url.endsWith(`/api/shelf/${targetEntry.gameId}/sessions`)) {
        const totalMinutes = serverSessions.reduce(
          (acc, s) => acc + s.durationMinutes,
          0
        );
        const lastNote =
          [...serverSessions]
            .reverse()
            .find((s) => Boolean(s.checkpointNote))?.checkpointNote ?? null;

        return new Response(
          JSON.stringify({
            gameId: targetEntry.gameId,
            title: targetEntry.title,
            coverUrl: targetEntry.coverUrl,
            platform: targetEntry.platform,
            status: 1,
            lastCheckpointNote: lastNote,
            totalMinutes,
            sessionCount: serverSessions.length,
            sessions: serverSessions,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.endsWith("/api/sessions/sess-2") && init?.method === "PUT") {
        const body = JSON.parse(String(init.body)) as {
          durationMinutes: number;
          checkpointNote: string | null;
          playedAt?: string;
        };
        putPayloads.push(body);
        serverSessions = serverSessions.map((s) =>
          s.id === "sess-2"
            ? {
                ...s,
                durationMinutes: body.durationMinutes,
                checkpointNote: body.checkpointNote,
              }
            : s
        );
        const totalMinutes = serverSessions.reduce(
          (acc, s) => acc + s.durationMinutes,
          0
        );
        serverShelf = serverShelf.map((item) => ({
          ...item,
          totalMinutes,
          lastCheckpointNote: body.checkpointNote,
          lastNote: body.checkpointNote,
        }));
        return new Response(
          JSON.stringify({
            sessionId: "sess-2",
            gameId: targetEntry.gameId,
            durationMinutes: body.durationMinutes,
            playedAt: "2026-11-28T20:00:00Z",
            checkpointNote: body.checkpointNote,
            totalMinutes,
            sessionCount: serverSessions.length,
            lastCheckpointNote: body.checkpointNote,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.endsWith("/api/sessions/sess-2") && init?.method === "DELETE") {
        serverSessions = serverSessions.filter((s) => s.id !== "sess-2");
        const totalMinutes = serverSessions.reduce(
          (acc, s) => acc + s.durationMinutes,
          0
        );
        const fallbackNote =
          serverSessions[serverSessions.length - 1]?.checkpointNote ?? null;
        serverShelf = serverShelf.map((item) => ({
          ...item,
          totalMinutes,
          sessionCount: serverSessions.length,
          lastCheckpointNote: fallbackNote,
          lastNote: fallbackNote,
        }));
        return new Response(
          JSON.stringify({
            deletedSessionId: "sess-2",
            gameId: targetEntry.gameId,
            totalMinutes,
            sessionCount: serverSessions.length,
            lastCheckpointNote: fallbackNote,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response("Not Found", { status: 404 });
    };

    render(
      <QueryProvider>
        <AuthProvider disableAutoRefresh fetchImpl={mockFetch}>
          <AuthSessionHydrator />
          <MemoryRouter initialEntries={["/estante/jogando-agora"]}>
            <Routes>
              <Route path="/estante/:statusSlug" element={<ShelfPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: `Ver save slots de ${targetEntry.title}`,
      })
    );

    const drawer = await screen.findByTestId("campaign-drawer");
    await within(drawer).findByText(/Ato II — combate por turnos incrível\./);

    // Edita SLOT #02
    fireEvent.click(
      within(drawer).getByRole("button", { name: "Editar save slot 2" })
    );

    const noteArea = within(drawer).getByLabelText(
      "Anotação do checkpoint"
    ) as HTMLTextAreaElement;
    expect(noteArea).toHaveAttribute("maxLength", "140");

    // Impõe limite estrito de 140 chars
    fireEvent.change(noteArea, { target: { value: "z".repeat(160) } });
    expect(noteArea.value).toHaveLength(140);
    expect(within(drawer).getByTestId("edit-slot-counter")).toHaveTextContent(
      "140/140"
    );

    fireEvent.change(noteArea, {
      target: { value: "Ato II — boss derrotado sem dano" },
    });
    fireEvent.click(within(drawer).getByRole("button", { name: "2h" }));
    fireEvent.click(
      within(drawer).getByRole("button", { name: "Salvar alterações" })
    );

    await waitFor(() => {
      expect(putPayloads).toHaveLength(1);
    });
    expect(putPayloads[0]).toEqual({
      durationMinutes: 120,
      checkpointNote: "Ato II — boss derrotado sem dano",
      playedAt: "2026-11-28T20:00:00Z",
    });

    await waitFor(() => {
      expect(
        screen.getAllByText(/Ato II — boss derrotado sem dano/).length
      ).toBeGreaterThanOrEqual(1);
    });

    // Apaga SLOT #02 via confirmação inline
    fireEvent.click(
      within(drawer).getByRole("button", { name: "Apagar save slot 2" })
    );
    fireEvent.click(
      within(drawer).getByRole("button", { name: "Confirmar exclusão" })
    );

    await waitFor(() => {
      expect(
        within(drawer).queryByTestId("save-slot-sess-2")
      ).not.toBeInTheDocument();
    });

    // LastCheckpointNote da estante volta para o SLOT #01
    await waitFor(() => {
      expect(screen.getAllByText(/Checkpoint inicial/).length).toBeGreaterThanOrEqual(
        1
      );
    });
  });

  test("no Perfil (Visão geral), clicar na capa abre o CampaignDrawer em modo standalone", async () => {
    const richShelf: ShelfEntryDto[] = [
      {
        ...mockShelfEntries[0]!,
        status: "quero-jogar",
        logs: [
          {
            id: "log-1",
            percentageReached: 0,
            minutesPlayed: 60,
            note: "Dia 1 no prólogo",
            sessionDate: "2026-11-20",
          },
          {
            id: "log-2",
            percentageReached: 0,
            minutesPlayed: 90,
            note: "Ato II — combate por turnos incrível.",
            sessionDate: "2026-11-28",
          },
        ],
      },
      ...mockShelfEntries.slice(1),
    ];

    render(
      <MemoryRouter initialEntries={["/perfil"]}>
        <ProfilePage
          player={mockPlayerProfile}
          shelf={richShelf}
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

    // Visão geral: clicar na capa do card na vitrine da estante
    fireEvent.click(
      screen.getByRole("button", {
        name: "Ver save slots de Clair Obscur: Expedition 33",
      })
    );

    const drawer = await screen.findByTestId("campaign-drawer");
    expect(within(drawer).getByText(/Dia 1 no prólogo/)).toBeInTheDocument();
    expect(
      within(drawer).getByText(/Ato II — combate por turnos incrível\./)
    ).toBeInTheDocument();

    fireEvent.click(
      within(drawer).getByRole("button", {
        name: "Fechar gaveta de save slots",
      })
    );
  });

  test("em jogo já zerado sem save slots, não exibe o bloco de nenhum save slot registrado", async () => {
    const completedEntry: ShelfEntryDto = {
      ...mockShelfEntries[0]!,
      id: "completed-no-slots",
      userGameId: "completed-no-slots",
      title: "Red Dead Redemption",
      status: "finalizados",
      platform: "Xbox 360",
      completionYear: 2016,
      completionTier: "MainStory",
      sessionCount: 0,
      logs: [],
      runs: [
        {
          id: "run-rdr-1",
          platform: "Xbox 360",
          status: "finalizados",
          completedYear: 2016,
          completionTier: "MainStory",
          isReplay: false,
        },
      ],
    };

    render(
      <MemoryRouter initialEntries={["/perfil"]}>
        <ProfilePage
          player={mockPlayerProfile}
          shelf={[completedEntry]}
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

    fireEvent.click(
      screen.getByRole("button", {
        name: "Ver save slots de Red Dead Redemption",
      })
    );

    const drawer = await screen.findByTestId("campaign-drawer");
    expect(within(drawer).getByText("RUN #1")).toBeInTheDocument();
    expect(
      within(drawer).queryByText(/Nenhum save slot registrado ainda/i)
    ).not.toBeInTheDocument();
  });
});
