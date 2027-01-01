import type { AuthTokenResponseDto } from "./types";

export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

export interface ApiClientOptions {
  baseUrl: string;
  getAccessToken: () => string | null;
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

const RATE_LIMIT_MESSAGE =
  "Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.";

export function extractErrorMessage(
  rawText: string,
  fallback: string,
  status?: number
): string {
  const trimmed = rawText.trim();
  if (!trimmed) {
    if (status === 429 || fallback === "Too Many Requests") {
      return RATE_LIMIT_MESSAGE;
    }
    return fallback;
  }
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
  }
  return trimmed;
}

export function createApiClient(options: ApiClientOptions) {
  const fetchFn = options.fetchImpl ?? fetch;
  let activeRefreshPromise: Promise<AuthTokenResponseDto | null> | null = null;
  let accountEpoch = 0;

  function withSessionLock<T>(task: () => Promise<T>): Promise<T> {
    const locks = globalThis.navigator?.locks;
    return locks ? (locks.request("spearow-refresh", task) as Promise<T>) : task();
  }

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
      throw new ApiError(401, extractErrorMessage(text, response.statusText, 401));
    }

    if (!response.ok) {
      const text = await response.text().catch(() => response.statusText);
      throw new ApiError(
        response.status,
        extractErrorMessage(text, response.statusText, response.status)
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
