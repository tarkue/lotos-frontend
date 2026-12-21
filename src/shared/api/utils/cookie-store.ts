import { TokenPair, TokenStorage } from "../models/token.model";

// BroadcastChannel never delivers messages to the sending channel object.
const channel =
  typeof window !== "undefined" && typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("lotos:session")
    : null;

export function subscribeToSessionChange(onChange: () => void) {
  channel?.addEventListener("message", onChange);
  return () => channel?.removeEventListener("message", onChange);
}

class CookieTokenStorage implements TokenStorage {
  private readonly ACCESS_TOKEN_KEY = "access_token";
  private readonly REFRESH_TOKEN_KEY = "refresh_token";
  private readonly TOKEN_TYPE_KEY = "token_type";

  private tabSession = this.getSessionId();

  assertCurrentSession() {
    if (this.getSessionId() === this.tabSession) return;
    // Another login already changed cookies but its broadcast may still be queued.
    location.reload();
    throw new Error("Сессия изменилась");
  }

  beginRotation() {
    // A terminated tab can lose the HTTP response after the server has committed.
    if (this.read("lotos_rotating")) throw new Error("Войдите снова");
    this.setCookie("lotos_rotating", "1", 7);
  }

  private read(name: string) {
    const entry = document.cookie
      .split(";")
      .find((item) => item.trimStart().startsWith(name + "="));
    if (!entry) return null;
    try {
      return decodeURIComponent(entry.slice(entry.indexOf("=") + 1)) || null;
    } catch {
      return null;
    }
  }

  // Для установки cookies
  private setCookie(name: string, value: string, days?: number) {
    if (typeof window === "undefined") return;

    let cookie = `${name}=${encodeURIComponent(
      value,
    )}; path=/; samesite=strict`;

    if (location.protocol === "https:") cookie += "; Secure";
    if (days) {
      const date = new Date();
      date.setTime(date.getTime() + days * 24 * 60 * 60 * 1000);
      cookie += `; expires=${date.toUTCString()}`;
    }

    document.cookie = cookie;
  }

  // Для удаления cookies
  private removeCookie(name: string) {
    if (typeof window === "undefined") return;
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  }

  getAccessToken(): string | null {
    return this.read(this.ACCESS_TOKEN_KEY) || null;
  }

  getRefreshToken(): string | null {
    return this.read(this.REFRESH_TOKEN_KEY) || null;
  }

  getTokenType(): string {
    return this.read(this.TOKEN_TYPE_KEY) || "bearer";
  }

  getSessionId() {
    return this.read("lotos_session");
  }

  setTokens(tokens: TokenPair, newSession = false): void {
    // Keep the login identity stable across token rotations and tabs.
    const session = newSession
      ? crypto.getRandomValues(new Uint32Array(4)).join("-")
      : this.getSessionId();
    if (session) this.setCookie("lotos_session", session, 7);
    if (newSession) this.tabSession = session;
    const { access_token, refresh_token, token_type = "bearer" } = tokens;

    this.setCookie(this.ACCESS_TOKEN_KEY, access_token, 30 / (24 * 60));

    // Refresh token - expires in 7 days
    this.setCookie(this.REFRESH_TOKEN_KEY, refresh_token, 7);

    this.setCookie(this.TOKEN_TYPE_KEY, token_type, 7);
    this.removeCookie("lotos_rotating");
    if (newSession) channel?.postMessage("changed");
  }

  clearTokens(): void {
    this.removeCookie(this.ACCESS_TOKEN_KEY);
    this.removeCookie(this.REFRESH_TOKEN_KEY);
    this.removeCookie(this.TOKEN_TYPE_KEY);
    this.removeCookie("lotos_session");
    this.removeCookie("lotos_rotating");
    this.tabSession = null;
    this.removeCookie("role");
    window.dispatchEvent(new Event("lotos:logout"));
    channel?.postMessage("changed");
  }
}
class ServerTokenStorage implements TokenStorage {
  assertCurrentSession() {}
  beginRotation() {}
  getAccessToken(): string | null {
    return null;
  }

  getRefreshToken(): string | null {
    return null;
  }

  getTokenType(): string {
    return "bearer";
  }

  getSessionId() {
    return null;
  }

  setTokens(): void {}

  clearTokens(): void {}
}

export const tokenStorage: TokenStorage =
  typeof window === "undefined"
    ? new ServerTokenStorage()
    : new CookieTokenStorage();
