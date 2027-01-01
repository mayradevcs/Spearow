import {
  ApiError,
  extractErrorMessage,
  type FetchLike,
} from "../../../shared/api/apiClient";
import type {
  AuthTokenResponseDto,
  ConfirmEmailRequestDto,
  LoginRequestDto,
  PlayerSummaryDto,
  RegisterRequestDto,
} from "../../../shared/api/types";

export function toPlayerSummary(data: AuthTokenResponseDto): PlayerSummaryDto {
  return {
    id: data.playerId,
    displayName: data.displayName,
    username: data.username,
    avatarUrl: data.avatarUrl ?? null,
  };
}

async function sendAuthJson<T>(
  path: string,
  body?: unknown,
  fetchImpl: FetchLike = fetch
): Promise<T> {
  const response = await fetchImpl(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const rawText = await response.text().catch(() => response.statusText);
    throw new ApiError(
      response.status,
      extractErrorMessage(rawText, response.statusText, response.status)
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) {
    return undefined as T;
  }

  return JSON.parse(text) as T;
}

export function loginRequest(
  payload: LoginRequestDto,
  fetchImpl: FetchLike = fetch
): Promise<AuthTokenResponseDto> {
  return sendAuthJson<AuthTokenResponseDto>(
    "/api/auth/login",
    payload,
    fetchImpl
  );
}

export function registerRequest(
  payload: RegisterRequestDto,
  fetchImpl: FetchLike = fetch
): Promise<void> {
  return sendAuthJson<void>("/api/auth/register", payload, fetchImpl);
}

export function confirmEmailRequest(
  payload: ConfirmEmailRequestDto,
  fetchImpl: FetchLike = fetch
): Promise<void> {
  return sendAuthJson<void>("/api/auth/confirm-email", payload, fetchImpl);
}

export function logoutRequest(fetchImpl: FetchLike = fetch): Promise<void> {
  return sendAuthJson<void>("/api/auth/logout", undefined, fetchImpl);
}

export function forgotPasswordRequest(email: string): Promise<void> {
  return sendAuthJson<void>("/api/auth/forgot-password", { email });
}

export function resetPasswordRequest(payload: {
  email: string;
  code: string;
  newPassword: string;
}): Promise<void> {
  return sendAuthJson<void>("/api/auth/reset-password", payload);
}
