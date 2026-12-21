import { BaseClient } from "../base/base.client";
import {
  LoginRequestDTO,
  MessageResponseDTO,
  RefreshTokenRequestDTO,
  RegisterRequestDTO,
  TokenResponseDTO,
  UserResponseDTO,
} from "../dto/auth.dto";

export class AuthClient extends BaseClient {
  constructor(baseURL?: string) {
    super(baseURL);
  }

  async register(data: RegisterRequestDTO): Promise<UserResponseDTO> {
    return await this.post("/auth/register", data);
  }

  async login(data: LoginRequestDTO): Promise<TokenResponseDTO> {
    return this.post("/auth/login", data);
  }

  forceRefreshToken(data: RefreshTokenRequestDTO): Promise<TokenResponseDTO> {
    return this.rotate(data.refresh_token);
  }

  async logout(data: RefreshTokenRequestDTO): Promise<MessageResponseDTO> {
    const session = this.tokenStorage.getSessionId();
    const revoke = () => {
      if (session !== this.tokenStorage.getSessionId())
        throw new Error("Сессия изменилась");
      this.tokenStorage.assertCurrentSession();
      const refresh_token =
        this.tokenStorage.getRefreshToken() ?? data.refresh_token;
      this.clearTokens();
      return this.post<RefreshTokenRequestDTO, MessageResponseDTO>(
        "/auth/logout",
        { refresh_token },
      );
    };
    return navigator.locks
      ? await navigator.locks.request("lotos-session", revoke)
      : revoke();
  }
}
