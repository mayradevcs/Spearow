import { useEffect } from "react";
import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { QueryProvider } from "../../src/app/QueryProvider";
import { AuthProvider, useAuth } from "../../src/app/AuthContext";
import { ShelfPage } from "../../src/features/shelf";
import { LogSessionModal } from "../../src/features/sessions";
import type { FetchLike } from "../../src/shared/api/apiClient";
import type {
  LogSessionRequestDto,
  ShelfEntryDto,
} from "../../src/shared/api/types";
import { mockPlayerProfile, mockShelfEntries } from "../fixtures/mockData";

function AuthSessionHydrator() {
  const { setSession } = useAuth();
  useEffect(() => {
    setSession("fake-jwt-token", {
      id: mockPlayerProfile.id,
      displayName: mockPlayerProfile.displayName,
      username: mockPlayerProfile.username,
    });
  }, [setSession]);
  return null;
}

describe("LogSessionModal", () => {
  test("impõe limite rígido de 140 caracteres no CheckpointNote", () => {
    const entry = mockShelfEntries[0]!;
    const noopFetch: FetchLike = async () => new Response("{}", { status: 200 });

    render(
      <QueryProvider>
        <AuthProvider disableAutoRefresh fetchImpl={noopFetch}>
          <LogSessionModal
            entry={entry}
            open
            onOpenChange={() => {}}
          />
        </AuthProvider>
      </QueryProvider>
    );

    const input = screen.getByLabelText(/Onde você parou/i) as HTMLTextAreaElement;
    expect(input).toHaveAttribute("maxLength", "140");

    const oversized = "x".repeat(165);
    fireEvent.change(input, { target: { value: oversized } });
    expect(input.value).toHaveLength(140);
    expect(screen.getByTestId("checkpoint-counter")).toHaveTextContent("140/140");
  });

  test("ao gravar sessão em Quero Jogar, invalida query do TanStack Query e promove para Jogando Agora", async () => {
    let serverShelf: ShelfEntryDto[] = mockShelfEntries.map((item) => ({ ...item }));
    const postedPayloads: LogSessionRequestDto[] = [];

    const mockFetch: FetchLike = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/api/shelf") && (!init?.method || init.method === "GET")) {
        return new Response(JSON.stringify(serverShelf), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      if (url.endsWith("/api/sessions") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as {
          shelfEntryId: string;
          durationMinutes: number;
          checkpointNote: string | null;
        };
        postedPayloads.push(body);

        serverShelf = serverShelf.map((item) =>
          item.id === body.shelfEntryId
            ? {
                ...item,
                status: item.status === "quero-jogar" ? "jogando-agora" : item.status,
                totalMinutes: item.totalMinutes + body.durationMinutes,
                sessionCount: item.sessionCount + 1,
                lastCheckpointNote: body.checkpointNote ?? item.lastCheckpointNote,
                lastNote: body.checkpointNote ?? item.lastNote,
              }
            : item
        );

        return new Response(
          JSON.stringify({
            sessionId: "0193748a-9999-7000-8000-000000000001",
            shelfEntryId: body.shelfEntryId,
            status: "jogando-agora",
            durationMinutes: body.durationMinutes,
            totalMinutes: body.durationMinutes,
            sessionCount: 1,
            lastCheckpointNote: body.checkpointNote,
            sessionDate: "2026-12-09",
          }),
          {
            status: 201,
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
          <MemoryRouter initialEntries={["/estante/quero-jogar"]}>
            <Routes>
              <Route path="/estante/:statusSlug" element={<ShelfPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryProvider>
    );

    // Elden Ring começa em Quero Jogar
    expect(await screen.findByText("Elden Ring")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Ver save slots de Elden Ring" }));
    const drawer = await screen.findByTestId("campaign-drawer");
    fireEvent.click(within(drawer).getByRole("button", { name: "Começar" }));

    // Modal aberto com aviso de promoção automática e duração inicial 1h
    expect(await screen.findByText(/Move para Jogando Agora/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "+30m" }));

    const checkpointInput = screen.getByLabelText(/Onde você parou/i);
    fireEvent.change(checkpointInput, {
      target: { value: "Derrotei Margit no Castelo Stormveil" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Salvar 1h 30m/i }));

    await waitFor(() => {
      expect(postedPayloads).toHaveLength(1);
    });
    expect(postedPayloads[0]).toEqual({
      shelfEntryId: "0193748a-2000-7000-8000-000000000002",
      durationMinutes: 90,
      checkpointNote: "Derrotei Margit no Castelo Stormveil",
      title: "Elden Ring",
      coverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co4jni.jpg",
      releaseYear: 2022,
      developer: "FromSoftware",
      platforms: ["PC", "PS5"],
      genres: ["Action RPG"],
      themes: ["Fantasia", "Mundo Aberto"],
    });

    // Após invalidação da query ["shelf"], a UI navega e mostra Elden Ring em Jogando Agora com o checkpoint atualizado
    await waitFor(() => {
      expect(screen.getAllByText(/“Derrotei Margit no Castelo Stormveil”/).length).toBeGreaterThan(0);
      expect(screen.getAllByText("Elden Ring").length).toBeGreaterThan(0);
    });

    // A gaveta segue aberta depois de salvar e esconde o resto da tela dos leitores.
    fireEvent.keyDown(screen.getByTestId("campaign-drawer"), { key: "Escape" });
    const playingTab = await screen.findByRole("link", { name: /Jogando Agora/i });
    const backlogTab = screen.getByRole("link", { name: /Quero Jogar/i });
    expect(playingTab).toHaveAttribute("aria-current", "page");
    expect(playingTab).toHaveTextContent("2");
    expect(backlogTab).toHaveTextContent("0");
  });

  test("ao abrir para jogo Pausado, exibe aviso de retomada para Jogando Agora e lembra o último checkpoint", () => {
    const pausedEntry: ShelfEntryDto = {
      ...mockShelfEntries[0]!,
      status: "pausados",
      lastCheckpointNote:
        "Parei antes da dungeon de água — falta pegar a chave azul",
      lastNote: "Parei antes da dungeon de água — falta pegar a chave azul",
    };
    const noopFetch: FetchLike = async () => new Response("{}", { status: 200 });

    render(
      <QueryProvider>
        <AuthProvider disableAutoRefresh fetchImpl={noopFetch}>
          <LogSessionModal entry={pausedEntry} open onOpenChange={() => {}} />
        </AuthProvider>
      </QueryProvider>
    );

    expect(
      screen.getByText(/Retoma para Jogando Agora/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Onde você parou:/i)).toBeInTheDocument();
    expect(
      screen.getByText(
        /Parei antes da dungeon de água — falta pegar a chave azul/
      )
    ).toBeInTheDocument();
  });
});
