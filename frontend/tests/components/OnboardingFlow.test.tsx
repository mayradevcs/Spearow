import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthProvider } from "../../src/app/AuthContext";
import { QueryProvider } from "../../src/app/QueryProvider";
import { AppRouter } from "../../src/app/router";
import type { FetchLike } from "../../src/shared/api/apiClient";
import { STATUS_TO_BACKEND } from "../../src/shared/lib/campaignRuns";
import type {
  AuthTokenResponseDto,
  CatalogFranchiseDto,
  CatalogGameDto,
  PlayerProfileDto,
} from "../../src/shared/api/types";

const BASE_AUTH: AuthTokenResponseDto = {
  accessToken: "jwt-memory-token",
  playerId: "01950000-0000-7000-8000-000000000001",
  displayName: "Mayra",
  username: "mayra",
  avatarUrl: null,
};

function makeProfile(
  overrides: Partial<PlayerProfileDto> = {}
): PlayerProfileDto {
  return {
    id: BASE_AUTH.playerId,
    displayName: "Mayra",
    username: "mayra",
    avatarUrl: null,
    email: "mayra@exemplo.com",
    emailConfirmed: true,
    bio: null,
    favoritePlatform: null,
    isProfilePublic: true,
    favoriteGenre: null,
    onboardingCompletedAtUtc: null,
    ownedPlatforms: [],
    ...overrides,
  };
}

const SAMPLE_DISCOVER_GAMES: CatalogGameDto[] = [
  {
    id: "01950000-0000-7000-8000-000000000101",
    igdbId: 14593,
    title: "Hollow Knight",
    slug: "hollow-knight",
    coverUrl: "",
    releaseYear: 2017,
    genres: ["Metroidvania"],
    platforms: ["PC", "Switch"],
    officialPlatforms: ["PC", "Switch"],
    availableShelfPlatforms: ["PC", "Switch", "Portátil", "Emulador"],
    themes: [],
    gameModes: [],
    registeredPlatforms: [],
  },
  {
    id: "01950000-0000-7000-8000-000000000102",
    igdbId: 1219,
    title: "Chrono Trigger",
    slug: "chrono-trigger",
    coverUrl: "",
    releaseYear: 1995,
    genres: ["RPG"],
    platforms: ["PC"],
    officialPlatforms: ["PC"],
    availableShelfPlatforms: ["PC", "Portátil", "Emulador"],
    themes: [],
    gameModes: [],
    registeredPlatforms: [],
  },
];

const SAMPLE_FRANCHISES: CatalogFranchiseDto[] = [
  {
    slug: "chrono",
    name: "Chrono",
    count: 2,
    coverUrl: "",
  },
  {
    slug: "hollow-knight",
    name: "Hollow Knight",
    count: 2,
    coverUrl: "",
  },
];

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderApp(initialPath: string, fetchImpl: FetchLike) {
  return render(
    <QueryProvider>
      <AuthProvider fetchImpl={fetchImpl}>
        <MemoryRouter initialEntries={[initialPath]}>
          <AppRouter />
        </MemoryRouter>
      </AuthProvider>
    </QueryProvider>
  );
}

describe("Fluxo de Onboarding (/onboarding)", () => {
  test("redireciona usuário autenticado com onboardingCompletedAtUtc === null para /onboarding", async () => {
    const mockFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.endsWith("/api/auth/refresh")) return jsonResponse(BASE_AUTH);
      if (url.endsWith("/api/profile")) {
        return jsonResponse(makeProfile({ onboardingCompletedAtUtc: null }));
      }
      if (url.endsWith("/api/shelf")) return jsonResponse({ items: [] });
      if (url.endsWith("/api/analytics")) return jsonResponse({});
      if (url.endsWith("/api/friends")) return jsonResponse([]);
      return jsonResponse([]);
    };

    renderApp("/", mockFetch);

    expect(
      await screen.findByRole("heading", { name: "Configuração inicial" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Seu setup" })
    ).toBeInTheDocument();
  });

  test("redireciona usuário com onboardingCompletedAtUtc preenchido que tenta acessar /onboarding para /", async () => {
    const mockFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.endsWith("/api/auth/refresh")) return jsonResponse(BASE_AUTH);
      if (url.endsWith("/api/profile")) {
        return jsonResponse(
          makeProfile({
            onboardingCompletedAtUtc: "2026-12-21T19:00:00Z",
          })
        );
      }
      if (url.endsWith("/api/shelf")) return jsonResponse({ items: [] });
      if (url.endsWith("/api/analytics")) {
        return jsonResponse({
          todayDate: "2026-12-21",
          countsByStatus: {
            "jogando-agora": 0,
            "quero-jogar": 0,
            pausados: 0,
            finalizados: 0,
            abandonados: 0,
          },
          totalGames: 0,
          totalMinutes: 0,
          totalSessions: 0,
          averageMinutesPerSession: 0,
          activeAverageProgressPct: 0,
          completionRatePct: 0,
          dominantGenre: null,
          todaySummary: { date: "2026-12-21", totalMinutes: 0, gameTitles: [] },
          yesterdaySummary: {
            date: "2026-12-20",
            totalMinutes: 0,
            gameTitles: [],
          },
          genreDistribution: [],
          platformDistribution: [],
          sessionRhythm: [],
          recentSessions: [],
          recommendation: null,
        });
      }
      if (url.endsWith("/api/friends")) return jsonResponse([]);
      return jsonResponse([]);
    };

    renderApp("/onboarding", mockFetch);

    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: "Configuração inicial" })
      ).not.toBeInTheDocument();
    });
    expect(await screen.findByText("@mayra")).toBeInTheDocument();
  });

  test("Pular por enquanto envia POST /api/me/onboarding/complete com {}, atualiza perfil global e navega sem loop", async () => {
    let capturedBody: string | null = null;
    let completed = false;

    const mockFetch: FetchLike = async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();

      if (url.endsWith("/api/auth/refresh")) return jsonResponse(BASE_AUTH);
      if (url.endsWith("/api/profile")) {
        return jsonResponse(
          makeProfile({
            onboardingCompletedAtUtc: completed ? "2026-12-21T19:15:00Z" : null,
          })
        );
      }
      if (url.endsWith("/api/me/onboarding/complete") && method === "POST") {
        capturedBody = String(init?.body ?? "");
        completed = true;
        return jsonResponse(
          makeProfile({
            onboardingCompletedAtUtc: "2026-12-21T19:15:00Z",
          })
        );
      }
      if (url.endsWith("/api/shelf")) return jsonResponse({ items: [] });
      if (url.endsWith("/api/analytics")) {
        return jsonResponse({
          todayDate: "2026-12-21",
          countsByStatus: {
            "jogando-agora": 0,
            "quero-jogar": 0,
            pausados: 0,
            finalizados: 0,
            abandonados: 0,
          },
          totalGames: 0,
          totalMinutes: 0,
          totalSessions: 0,
          averageMinutesPerSession: 0,
          activeAverageProgressPct: 0,
          completionRatePct: 0,
          dominantGenre: null,
          todaySummary: { date: "2026-12-21", totalMinutes: 0, gameTitles: [] },
          yesterdaySummary: {
            date: "2026-12-20",
            totalMinutes: 0,
            gameTitles: [],
          },
          genreDistribution: [],
          platformDistribution: [],
          sessionRhythm: [],
          recentSessions: [],
          recommendation: null,
        });
      }
      if (url.endsWith("/api/friends")) return jsonResponse([]);
      return jsonResponse([]);
    };

    renderApp("/", mockFetch);

    const skipButton = await screen.findByRole("button", {
      name: /Pular por enquanto/i,
    });
    fireEvent.click(skipButton);

    await waitFor(() => {
      expect(capturedBody).toBe("{}");
    });

    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: "Configuração inicial" })
      ).not.toBeInTheDocument();
    });
  });

  test("Concluir envia dados opcionais para /api/me/onboarding/complete e adiciona jogo em Jogando Agora na estante", async () => {
    const captured: {
      onboarding: Record<string, unknown> | null;
      shelf: Record<string, unknown> | null;
    } = {
      onboarding: null,
      shelf: null,
    };
    let completed = false;

    const mockFetch: FetchLike = async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();

      if (url.endsWith("/api/auth/refresh")) return jsonResponse(BASE_AUTH);
      if (url.endsWith("/api/profile")) {
        return jsonResponse(
          makeProfile({
            onboardingCompletedAtUtc: completed ? "2026-12-21T19:20:00Z" : null,
          })
        );
      }
      if (url.endsWith("/api/games/discover")) {
        return jsonResponse([
          {
            slug: "destaques",
            name: "Destaques",
            tagline: "Catálogo",
            games: SAMPLE_DISCOVER_GAMES,
          },
        ]);
      }
      if (url.includes("/api/catalog/franchises")) {
        return jsonResponse(SAMPLE_FRANCHISES);
      }
      if (url.endsWith("/api/shelf") && method === "POST") {
        captured.shelf = JSON.parse(String(init?.body ?? "{}")) as Record<
          string,
          unknown
        >;
        return jsonResponse({
          id: "01950000-0000-7000-8000-000000000999",
          gameId: SAMPLE_DISCOVER_GAMES[1].id,
          igdbId: SAMPLE_DISCOVER_GAMES[1].igdbId,
          title: SAMPLE_DISCOVER_GAMES[1].title,
          coverUrl: "",
          releaseYear: 1995,
          genres: ["RPG"],
          platforms: ["PC"],
          platform: "PC",
          status: "Playing",
          runs: [],
        });
      }
      if (url.endsWith("/api/me/onboarding/complete") && method === "POST") {
        captured.onboarding = JSON.parse(String(init?.body ?? "{}")) as Record<
          string,
          unknown
        >;
        completed = true;
        return jsonResponse(
          makeProfile({
            bio: "Fã de RPGs e metroidvanias",
            favoritePlatform: "PC",
            ownedPlatforms: ["PC", "Switch"],
            onboardingCompletedAtUtc: "2026-12-21T19:20:00Z",
          })
        );
      }
      if (url.endsWith("/api/shelf")) return jsonResponse({ items: [] });
      if (url.endsWith("/api/analytics")) {
        return jsonResponse({
          todayDate: "2026-12-21",
          countsByStatus: {
            "jogando-agora": 0,
            "quero-jogar": 0,
            pausados: 0,
            finalizados: 0,
            abandonados: 0,
          },
          totalGames: 0,
          totalMinutes: 0,
          totalSessions: 0,
          averageMinutesPerSession: 0,
          activeAverageProgressPct: 0,
          completionRatePct: 0,
          dominantGenre: null,
          todaySummary: { date: "2026-12-21", totalMinutes: 0, gameTitles: [] },
          yesterdaySummary: {
            date: "2026-12-20",
            totalMinutes: 0,
            gameTitles: [],
          },
          genreDistribution: [],
          platformDistribution: [],
          sessionRhythm: [],
          recentSessions: [],
          recommendation: null,
        });
      }
      if (url.endsWith("/api/friends")) return jsonResponse([]);
      return jsonResponse([]);
    };

    renderApp("/onboarding", mockFetch);

    await screen.findByRole("heading", { name: "Seu setup" });

    // Lista enxuta sem PS1, com PS2 e Xbox moderno, e avatar sólido plano
    expect(screen.queryByRole("button", { name: "PS1" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "PS2" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xbox Series" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xbox One" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xbox 360" })).toBeInTheDocument();
    const previewAvatar = screen.getByTestId("onboarding-preview-avatar");
    expect(previewAvatar.className).not.toContain("bg-gradient");

    // Passo 1: seleciona plataformas (ownedPlatforms -> habilita favoritePlatform) e bio
    fireEvent.click(screen.getByRole("button", { name: "PC" }));
    fireEvent.click(screen.getByRole("button", { name: "Switch" }));
    const pcButtons = screen.getAllByRole("button", { name: "PC" });
    expect(pcButtons).toHaveLength(2);
    fireEvent.click(pcButtons[1]); // Plataforma principal -> PC

    fireEvent.change(screen.getByLabelText("Bio curta"), {
      target: { value: "Fã de RPGs e metroidvanias" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Continuar/i }));

    // Passo 2: seleciona Jogo Favorito, Franquia Favorita, Guilty Pleasure e Jogando Agora
    await screen.findByText("Hollow Knight");
    await screen.findByText("Chrono Trigger");

    fireEvent.click(screen.getByRole("button", { name: /Hollow Knight/i }));
    await screen.findByRole("button", { name: /^Chrono\b/i });
    fireEvent.click(screen.getByRole("button", { name: /^Chrono\b/i }));
    fireEvent.click(screen.getByRole("button", { name: /Chrono Trigger/i }));
    fireEvent.click(
      screen.getByRole("button", { name: "Selecionar slot Jogando Agora" })
    );
    fireEvent.click(screen.getByRole("button", { name: /Chrono Trigger/i }));

    fireEvent.click(screen.getByRole("button", { name: "Concluir" }));

    await waitFor(() => {
      expect(captured.shelf).not.toBeNull();
      expect(captured.onboarding).not.toBeNull();
    });

    expect(captured.shelf?.igdbId).toBe(1219);
    expect(captured.shelf?.status).toBe(STATUS_TO_BACKEND["jogando-agora"]);

    expect(captured.onboarding).toEqual({
      bio: "Fã de RPGs e metroidvanias",
      favoritePlatform: "PC",
      ownedPlatforms: ["PC", "Switch"],
      favoriteGameId: SAMPLE_DISCOVER_GAMES[0].id,
      favoriteFranchiseSlug: "chrono",
      favoriteFranchiseName: "Chrono",
      guiltyPleasureGameId: SAMPLE_DISCOVER_GAMES[1].id,
    });

    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: "Configuração inicial" })
      ).not.toBeInTheDocument();
    });
  });

  test("exibe erro real da API na tela e preserva o que o usuário preencheu quando /api/me/onboarding/complete falha", async () => {
    const mockFetch: FetchLike = async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();

      if (url.endsWith("/api/auth/refresh")) return jsonResponse(BASE_AUTH);
      if (url.endsWith("/api/profile")) {
        return jsonResponse(makeProfile({ onboardingCompletedAtUtc: null }));
      }
      if (url.endsWith("/api/games/discover")) return jsonResponse([]);
      if (url.endsWith("/api/me/onboarding/complete") && method === "POST") {
        return new Response("Erro ao salvar onboarding no servidor.", {
          status: 500,
          statusText: "Internal Server Error",
        });
      }
      if (url.endsWith("/api/shelf")) return jsonResponse({ items: [] });
      return jsonResponse([]);
    };

    renderApp("/onboarding", mockFetch);

    await screen.findByRole("heading", { name: "Seu setup" });

    fireEvent.change(screen.getByLabelText("Bio curta"), {
      target: { value: "Minha bio preservada" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Continuar/i }));
    await screen.findByRole("heading", { name: "Semente da estante" });

    fireEvent.click(screen.getByRole("button", { name: "Concluir" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Erro ao salvar onboarding no servidor.");

    // Volta para o Passo 1 e confirma que o texto preenchido foi preservado
    fireEvent.click(screen.getByRole("button", { name: /Voltar/i }));
    expect(screen.getByLabelText("Bio curta")).toHaveValue(
      "Minha bio preservada"
    );
  });

  test("envia metadata IGDB de favoriteGame e guiltyPleasureGame quando jogos ainda não possuem UUID local", async () => {
    const igdbOnlyGames: CatalogGameDto[] = [
      {
        ...SAMPLE_DISCOVER_GAMES[0],
        id: "igdb-14593",
      },
      {
        ...SAMPLE_DISCOVER_GAMES[1],
        id: "igdb-1219",
      },
    ];

    let capturedOnboarding: Record<string, unknown> | null = null;

    const mockFetch: FetchLike = async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();

      if (url.endsWith("/api/auth/refresh")) return jsonResponse(BASE_AUTH);
      if (url.endsWith("/api/profile")) {
        return jsonResponse(makeProfile({ onboardingCompletedAtUtc: null }));
      }
      if (url.endsWith("/api/games/discover")) {
        return jsonResponse([
          {
            slug: "destaques",
            name: "Destaques",
            tagline: "Catálogo",
            games: igdbOnlyGames,
          },
        ]);
      }
      if (url.includes("/api/catalog/franchises")) {
        return jsonResponse(SAMPLE_FRANCHISES);
      }
      if (url.endsWith("/api/me/onboarding/complete") && method === "POST") {
        capturedOnboarding = JSON.parse(String(init?.body ?? "{}"));
        return jsonResponse(
          makeProfile({
            onboardingCompletedAtUtc: "2026-12-21T20:00:00Z",
          })
        );
      }
      if (url.endsWith("/api/shelf")) return jsonResponse({ items: [] });
      return jsonResponse([]);
    };

    renderApp("/onboarding", mockFetch);

    await screen.findByRole("heading", { name: "Seu setup" });
    fireEvent.click(screen.getByRole("button", { name: /Continuar/i }));

    await screen.findByText("Hollow Knight");
    await screen.findByText("Chrono Trigger");

    fireEvent.click(screen.getByRole("button", { name: /Hollow Knight/i }));
    fireEvent.click(
      screen.getByRole("button", { name: "Selecionar slot Guilty Pleasure" })
    );
    fireEvent.click(screen.getByRole("button", { name: /Chrono Trigger/i }));

    fireEvent.click(screen.getByRole("button", { name: "Concluir" }));

    await waitFor(() => {
      expect(capturedOnboarding).not.toBeNull();
    });

    expect(capturedOnboarding).toMatchObject({
      favoriteGame: {
        igdbId: 14593,
        title: "Hollow Knight",
      },
      guiltyPleasureGame: {
        igdbId: 1219,
        title: "Chrono Trigger",
      },
    });
  });

  test("permite editar nome com preview ao vivo no Passo 1 e selecionar até 2 jogos em Quero Jogar no Passo 2", async () => {
    const shelfPayloads: Array<Record<string, unknown>> = [];
    let capturedOnboarding: Record<string, unknown> | null = null;

    const mockFetch: FetchLike = async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();

      if (url.endsWith("/api/auth/refresh")) return jsonResponse(BASE_AUTH);
      if (url.endsWith("/api/profile")) {
        return jsonResponse(makeProfile({ onboardingCompletedAtUtc: null }));
      }
      if (url.endsWith("/api/games/discover")) {
        return jsonResponse([
          {
            slug: "destaques",
            name: "Destaques",
            tagline: "Catálogo",
            games: SAMPLE_DISCOVER_GAMES,
          },
        ]);
      }
      if (url.includes("/api/catalog/franchises")) {
        return jsonResponse(SAMPLE_FRANCHISES);
      }
      if (url.endsWith("/api/shelf") && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}")) as Record<
          string,
          unknown
        >;
        shelfPayloads.push(body);
        return jsonResponse({
          id: `01950000-0000-7000-8000-00000000090${shelfPayloads.length}`,
          gameId: `01950000-0000-7000-8000-00000000010${shelfPayloads.length}`,
          igdbId: body.igdbId,
          title: body.title,
          coverUrl: "",
          releaseYear: 2017,
          genres: ["RPG"],
          platforms: ["PC"],
          platform: "PC",
          status: body.status,
          runs: [],
        });
      }
      if (url.endsWith("/api/me/onboarding/complete") && method === "POST") {
        capturedOnboarding = JSON.parse(String(init?.body ?? "{}"));
        return jsonResponse(
          makeProfile({
            displayName: "Mayra HUD",
            onboardingCompletedAtUtc: "2026-12-21T20:10:00Z",
          })
        );
      }
      if (url.endsWith("/api/shelf")) return jsonResponse({ items: [] });
      if (url.endsWith("/api/analytics")) return jsonResponse({});
      if (url.endsWith("/api/friends")) return jsonResponse([]);
      return jsonResponse([]);
    };

    renderApp("/onboarding", mockFetch);

    await screen.findByRole("heading", { name: "Seu setup" });

    const nameInput = screen.getByLabelText("Como quer ser chamado");
    fireEvent.change(nameInput, { target: { value: "Mayra HUD" } });
    expect(screen.getByText("Mayra HUD")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Continuar/i }));

    await screen.findByText("Hollow Knight");
    await screen.findByText("Chrono Trigger");

    fireEvent.click(
      screen.getByRole("button", { name: "Selecionar slot Quero Jogar" })
    );
    fireEvent.click(screen.getByRole("button", { name: /Hollow Knight/i }));
    fireEvent.click(screen.getByRole("button", { name: /Chrono Trigger/i }));

    expect(screen.getByText("2/2")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Concluir" }));

    await waitFor(() => {
      expect(capturedOnboarding).not.toBeNull();
      expect(shelfPayloads).toHaveLength(2);
    });

    expect(capturedOnboarding).toMatchObject({
      displayName: "Mayra HUD",
    });
    expect(shelfPayloads.map((p) => p.igdbId)).toEqual([14593, 1219]);
    expect(
      shelfPayloads.every(
        (p) => p.status === STATUS_TO_BACKEND["quero-jogar"]
      )
    ).toBe(true);
  });

  test("permite limpar qualquer slot preenchido com botão × e mantém Vaga 1 / Vaga 2 sem quebra de linha", async () => {
    const mockFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.endsWith("/api/auth/refresh")) return jsonResponse(BASE_AUTH);
      if (url.endsWith("/api/profile")) {
        return jsonResponse(makeProfile({ onboardingCompletedAtUtc: null }));
      }
      if (url.endsWith("/api/games/discover")) {
        return jsonResponse([
          {
            slug: "destaques",
            name: "Destaques",
            tagline: "Catálogo",
            games: SAMPLE_DISCOVER_GAMES,
          },
        ]);
      }
      if (url.includes("/api/catalog/franchises")) {
        return jsonResponse(SAMPLE_FRANCHISES);
      }
      if (url.endsWith("/api/shelf")) return jsonResponse({ items: [] });
      return jsonResponse([]);
    };

    renderApp("/onboarding", mockFetch);

    await screen.findByRole("heading", { name: "Seu setup" });
    fireEvent.click(screen.getByRole("button", { name: /Continuar/i }));

    const vaga1 = await screen.findByText("Vaga 1");
    const vaga2 = screen.getByText("Vaga 2");
    expect(vaga1.className).toContain("whitespace-nowrap");
    expect(vaga2.className).toContain("whitespace-nowrap");

    await screen.findByText("Hollow Knight");
    fireEvent.click(screen.getByRole("button", { name: /Hollow Knight/i }));
    expect(screen.getByLabelText("Limpar Jogo Favorito")).toBeInTheDocument();

    await screen.findByRole("button", { name: /^Chrono\b/i });
    fireEvent.click(screen.getByRole("button", { name: /^Chrono\b/i }));
    expect(
      screen.getByLabelText("Limpar Franquia Favorita")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Chrono Trigger/i }));
    expect(
      screen.getByLabelText("Limpar Guilty Pleasure")
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Selecionar slot Jogando Agora" })
    );
    fireEvent.click(screen.getByRole("button", { name: /Hollow Knight/i }));
    expect(screen.getByLabelText("Limpar Jogando Agora")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Selecionar slot Quero Jogar" })
    );
    fireEvent.click(screen.getByRole("button", { name: /Chrono Trigger/i }));
    expect(
      screen.getByLabelText("Limpar Chrono Trigger de Quero Jogar")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Limpar Jogo Favorito"));
    fireEvent.click(screen.getByLabelText("Limpar Franquia Favorita"));
    fireEvent.click(screen.getByLabelText("Limpar Guilty Pleasure"));
    fireEvent.click(screen.getByLabelText("Limpar Jogando Agora"));
    fireEvent.click(
      screen.getByLabelText("Limpar Chrono Trigger de Quero Jogar")
    );

    expect(
      screen.queryByLabelText("Limpar Jogo Favorito")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Limpar Franquia Favorita")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Limpar Guilty Pleasure")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Limpar Jogando Agora")
    ).not.toBeInTheDocument();
    expect(screen.getByText("0/2")).toBeInTheDocument();
  });
});
