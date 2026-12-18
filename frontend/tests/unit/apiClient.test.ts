import { describe, expect, test } from "bun:test";
import {
  ApiError,
  createApiClient,
  type FetchLike,
} from "../../src/shared/api/apiClient";

describe("apiClient (sem localStorage + singleton 401 refresh lock)", () => {
  test("envia Authorization Bearer em memória e credentials include sem tocar localStorage", async () => {
    let capturedHeaders: HeadersInit | undefined;
    let capturedCredentials: RequestCredentials | undefined;

    const mockFetch: FetchLike = async (_input, init) => {
      capturedHeaders = init?.headers;
      capturedCredentials = init?.credentials;
      return new Response(JSON.stringify({ status: "healthy" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const client = createApiClient({
      baseUrl: "http://localhost:5000",
      getAccessToken: () => "mem-jwt-token",
      fetchImpl: mockFetch,
    });

    const result = await client.get<{ status: string }>("/health");
    expect(result.status).toBe("healthy");
    expect(capturedCredentials).toBe("include");
    expect((capturedHeaders as Record<string, string>)["Authorization"]).toBe(
      "Bearer mem-jwt-token"
    );
  });

  test("3 requisições paralelas com 401 disparam exatamente 1 POST /api/auth/refresh e todas repetem com novo token", async () => {
    let currentToken: string | null = "expired-token";
    let refreshCalls = 0;
    let refreshCredentials: RequestCredentials | undefined;

    const mockFetch: FetchLike = async (input, init) => {
      const url = String(input);
      if (url.endsWith("/api/auth/refresh")) {
        refreshCalls += 1;
        refreshCredentials = init?.credentials;
        await new Promise((r) => setTimeout(r, 15));
        return new Response(
          JSON.stringify({
            accessToken: "fresh-token",
            playerId: "0193748a-0000-7000-8000-000000000001",
            displayName: "Mayra Silva",
            username: "mayra",
            avatarColor: "violet",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      const authHeader = (init?.headers as Record<string, string> | undefined)?.[
        "Authorization"
      ];
      if (authHeader !== "Bearer fresh-token") {
        return new Response("Unauthorized", { status: 401 });
      }

      return new Response(JSON.stringify({ path: url }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const client = createApiClient({
      baseUrl: "",
      getAccessToken: () => currentToken,
      onTokenRefreshed: (res) => {
        currentToken = res.accessToken;
      },
      fetchImpl: mockFetch,
    });

    const [r1, r2, r3] = await Promise.all([
      client.get<{ path: string }>("/api/profile"),
      client.get<{ path: string }>("/api/shelf"),
      client.get<{ path: string }>("/api/analytics"),
    ]);

    expect(refreshCalls).toBe(1);
    expect(refreshCredentials).toBe("include");
    expect(currentToken).toBe("fresh-token");
    expect(r1.path).toBe("/api/profile");
    expect(r2.path).toBe("/api/shelf");
    expect(r3.path).toBe("/api/analytics");
  });

  test("chama onAuthFailed e rejeita todas as requisições quando refresh retorna 401", async () => {
    let currentToken: string | null = "expired-token";
    let refreshCalls = 0;
    let authFailedCalls = 0;

    const mockFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.endsWith("/api/auth/refresh")) {
        refreshCalls += 1;
        return new Response("Unauthorized", { status: 401 });
      }
      return new Response("Unauthorized", { status: 401 });
    };

    const client = createApiClient({
      baseUrl: "",
      getAccessToken: () => currentToken,
      onAuthFailed: () => {
        authFailedCalls += 1;
        currentToken = null;
      },
      fetchImpl: mockFetch,
    });

    const results = await Promise.allSettled([
      client.get("/api/profile"),
      client.get("/api/shelf"),
    ]);

    expect(refreshCalls).toBe(1);
    expect(authFailedCalls).toBe(1);
    expect(currentToken).toBeNull();
    for (const r of results) {
      expect(r.status).toBe("rejected");
      if (r.status === "rejected") {
        expect(r.reason).toBeInstanceOf(ApiError);
        expect((r.reason as ApiError).status).toBe(401);
      }
    }
  });

  test("não dispara refresh quando /api/auth/login retorna 401", async () => {
    let refreshCalls = 0;

    const mockFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.endsWith("/api/auth/refresh")) {
        refreshCalls += 1;
      }
      return new Response("Unauthorized", { status: 401 });
    };

    const client = createApiClient({
      baseUrl: "",
      getAccessToken: () => null,
      fetchImpl: mockFetch,
    });

    await expect(
      client.post("/api/auth/login", { email: "a@b.com", password: "wrong" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(refreshCalls).toBe(0);
  });

  test("repassa AbortSignal nas chamadas get", async () => {
    let capturedSignal: AbortSignal | null | undefined;
    const mockFetch: FetchLike = async (_input, init) => {
      capturedSignal = init?.signal;
      return new Response(JSON.stringify({ items: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const client = createApiClient({
      baseUrl: "",
      getAccessToken: () => null,
      fetchImpl: mockFetch,
    });

    const controller = new AbortController();
    await client.get("/api/games/search?q=zelda", { signal: controller.signal });
    expect(capturedSignal).toBe(controller.signal);
  });
});
