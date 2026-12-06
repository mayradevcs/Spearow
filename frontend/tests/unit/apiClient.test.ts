import { describe, expect, test } from "bun:test";
import { createApiClient, type FetchLike } from "../../src/shared/api/apiClient";

describe("apiClient (sem localStorage)", () => {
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
});
