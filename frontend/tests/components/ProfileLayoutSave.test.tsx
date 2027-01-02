import { describe, expect, test } from "bun:test";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { AuthProvider, useOptionalAuth } from "../../src/app/AuthContext";
import { useProfileLayout } from "../../src/features/profile/api/profileLayoutApi";
import { useNotice } from "../../src/shared/lib/notice";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("layout do perfil", () => {
  test("não grava por cima quando o layout salvo não carregou", async () => {
    const puts: string[] = [];
    let gets = 0;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <AuthProvider
          fetchImpl={async (input, init) => {
            const url = String(input);
            if (url.endsWith("/api/auth/refresh")) {
              return json({ accessToken: "t", expiresIn: 900, player: { id: "1", username: "mayra" } });
            }
            if (init?.method === "PUT") puts.push(url);
            else if (url.endsWith("/api/profile/layout")) gets += 1;
            return json("falha", 500);
          }}
        >
          {children}
        </AuthProvider>
      </QueryClientProvider>
    );

    const { result } = renderHook(() => ({ auth: useOptionalAuth(), notice: useNotice(), ...useProfileLayout() }), { wrapper });
    await waitFor(() => expect(gets).toBeGreaterThan(0));
    expect(result.current.auth?.isAuthenticated).toBe(true);

    await act(async () => {
      result.current.save({ pinnedPlatinums: ["a"] });
      await result.current.publish({ headerGameId: "b" });
      await new Promise((done) => setTimeout(done, 650));
    });

    expect(puts).toEqual([]);
    expect(result.current.notice).toBe("Não foi possível salvar seu perfil. Tente de novo.");
  });
});
