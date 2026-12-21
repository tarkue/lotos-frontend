export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type?: string;
}

export interface TokenStorage {
  getAccessToken(): string | null;
  getRefreshToken(): string | null;
  assertCurrentSession(): void;
  beginRotation(): void;
  getSessionId(): string | null;
  setTokens(tokens: TokenPair, newSession?: boolean): void;
  clearTokens(): void;
}
