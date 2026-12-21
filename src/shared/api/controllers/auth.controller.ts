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

  logout(data: RefreshTokenRequestDTO): Promise<MessageResponseDTO> {
    this.clearTokens();
    return this.post("/auth/logout", data);
  }
}
