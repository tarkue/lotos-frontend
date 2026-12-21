import { AxiosInstance } from "axios";
import { TokenPair, TokenStorage } from "../models/token.model";

const pending = new Map<string, Promise<TokenPair>>();

export function rotateTokens(
  client: AxiosInstance,
  storage: TokenStorage,
  refresh: string,
) {
  if (!refresh || typeof window === "undefined") {
    return Promise.reject(new Error("Нет браузерной сессии"));
  }
  storage.assertCurrentSession();
  const existing = pending.get(refresh);
  if (existing) return existing;

  const sessionId = storage.getSessionId();
  async function rotate() {
    if (sessionId !== storage.getSessionId())
      throw new Error("Сессия изменилась");
    // A different tab may already have rotated this single-use token.
    const current = storage.getRefreshToken();
    if (current !== refresh) {
      const access = storage.getAccessToken();
      if (current && access)
        return { access_token: access, refresh_token: current };
      throw new Error("Сессия завершена");
    }
    try {
      storage.beginRotation();
      const { data } = await client.post<TokenPair>("/auth/refresh", {
        refresh_token: refresh,
      });
      if (
        storage.getSessionId() !== sessionId ||
        storage.getRefreshToken() !== refresh
      )
        throw new Error("Сессия изменилась");
      if (!data.access_token || !data.refresh_token)
        throw new Error("Некорректный ответ сервера");
      storage.setTokens(data);
      return data;
    } catch (error) {
      // A lost response is indistinguishable from a committed rotation.
      if (
        storage.getSessionId() === sessionId &&
        storage.getRefreshToken() === refresh
      )
        storage.clearTokens();
      throw error;
    }
  }

  // Reusing a refresh token revokes every session. Fail closed on browsers
  // without cross-tab mutual exclusion instead of racing another tab.
  if (!navigator.locks) {
    return Promise.reject(new Error("Войдите снова для продолжения"));
  }
  const operation = navigator.locks.request("lotos-session", rotate);
  const result = Promise.resolve(operation).finally(() =>
    pending.delete(refresh),
  );
  pending.set(refresh, result);
  return result;
}
