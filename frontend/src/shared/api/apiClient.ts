import type { AuthTokenResponseDto } from "./types";

export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

export interface ApiClientOptions {
  baseUrl: string;
  getAccessToken: () => string | null;
  /** Devolver `false` indica que a sessão passou a ser de outra conta. */
  onTokenRefreshed?: (response: AuthTokenResponseDto) => boolean | void;
  onAuthFailed?: () => void;
  fetchImpl?: FetchLike;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function extractErrorMessage(rawText: string, fallback: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return fallback;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (typeof parsed === "string" && parsed.trim()) {
      return parsed;
    }
    if (
      parsed &&
      typeof parsed === "object" &&
      "detail" in parsed &&
      typeof (parsed as { detail: unknown }).detail === "string"
    ) {
      return (parsed as { detail: string }).detail;
    }
    if (
      parsed &&
      typeof parsed === "object" &&
      "title" in parsed &&
      typeof (parsed as { title: unknown }).title === "string"
    ) {
      return (parsed as { title: string }).title;
    }
  } catch {
    // Texto plano retornado pelo servidor
  }
  return trimmed;
}

export function createApiClient(options: ApiClientOptions) {
  const fetchFn = options.fetchImpl ?? fetch;
  let activeRefreshPromise: Promise<AuthTokenResponseDto | null> | null = null;
  let accountEpoch = 0;

  function withSessionLock<T>(task: () => Promise<T>): Promise<T> {
    // Entre abas: a API trata dois refresh com o mesmo cookie como reuso e encerra a sessão.
    const locks = globalThis.navigator?.locks;
    return locks ? (locks.request("spearow-refresh", task) as Promise<T>) : task();
  }

  /** Espera o refresh em andamento, para a resposta dele não desfazer o que `task` fizer. */
  async function runAfterRefresh<T>(task: () => Promise<T>): Promise<T> {
    await activeRefreshPromise;
    return withSessionLock(task);
  }

  async function refreshToken(): Promise<AuthTokenResponseDto | null> {
    if (activeRefreshPromise) {
      return activeRefreshPromise;
    }

    const rotate = async (): Promise<AuthTokenResponseDto | null> => {
      try {
        const response = await fetchFn(`${options.baseUrl}/api/auth/refresh`, {
          method: "POST",
          credentials: "include",
        });

        if (!response.ok) {
          // Só uma recusa encerra a sessão; 5xx e falha de rede tentam de novo depois.
          if ([400, 401, 403].includes(response.status)) {
            options.onAuthFailed?.();
          }
          return null;
        }

        const data = (await response.json()) as AuthTokenResponseDto;
        if (options.onTokenRefreshed?.(data) === false) {
          accountEpoch += 1;
          return null;
        }
        return data;
      } catch {
        return null;
      }
    };

    const pending = withSessionLock(rotate);
    activeRefreshPromise = pending.finally(() => {
      activeRefreshPromise = null;
    });

    return activeRefreshPromise;
  }

  async function request<T>(
    path: string,
    init: RequestInit = {},
    isRetry = false,
    overrideToken?: string
  ): Promise<T> {
    const usedToken = overrideToken ?? options.getAccessToken();
    const epoch = accountEpoch;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(init.headers as Record<string, string> | undefined),
    };

    if (usedToken) {
      headers["Authorization"] = `Bearer ${usedToken}`;
    }

    const response = await fetchFn(`${options.baseUrl}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });

    if (
      response.status === 401 &&
      !isRetry &&
      !path.startsWith("/api/auth/")
    ) {
      const latestToken = options.getAccessToken();
      if (epoch === accountEpoch && latestToken && latestToken !== usedToken) {
        return request<T>(path, init, true, latestToken);
      }

      const refreshed = await refreshToken();
      if (epoch === accountEpoch && refreshed?.accessToken) {
        return request<T>(path, init, true, refreshed.accessToken);
      }

      const text = await response.text().catch(() => response.statusText);
      throw new ApiError(401, extractErrorMessage(text, response.statusText));
    }

    if (!response.ok) {
      const text = await response.text().catch(() => response.statusText);
      throw new ApiError(
        response.status,
        extractErrorMessage(text, response.statusText)
      );
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const bodyText = await response.text();
    if (!bodyText) {
      return undefined as T;
    }

    return JSON.parse(bodyText) as T;
  }

  return {
    get: <T>(path: string, init?: { signal?: AbortSignal }) =>
      request<T>(path, { method: "GET", signal: init?.signal }),
    post: <T>(path: string, body?: unknown) =>
      request<T>(path, {
        method: "POST",
        body: body !== undefined ? JSON.stringify(body) : undefined,
      }),
    put: <T>(path: string, body?: unknown) =>
      request<T>(path, {
        method: "PUT",
        body: body !== undefined ? JSON.stringify(body) : undefined,
      }),
    patch: <T>(path: string, body?: unknown) =>
      request<T>(path, {
        method: "PATCH",
        body: body !== undefined ? JSON.stringify(body) : undefined,
      }),
    delete: <T>(path: string, body?: unknown) =>
      request<T>(path, {
        method: "DELETE",
        body: body !== undefined ? JSON.stringify(body) : undefined,
      }),
    refreshToken,
    runAfterRefresh,
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}
