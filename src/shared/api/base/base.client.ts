import { requestHost } from "#request-host";
import axios, {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";
import { TokenPair } from "../models/token.model";
import { tokenStorage } from "../utils/cookie-store";
import { rotateTokens } from "./session";

type SessionRequest = InternalAxiosRequestConfig & {
  retried?: boolean;
  sessionId?: string | null;
};

function isPublic(url = "") {
  return /^\/?(auth\/|organization(?:$|\?)|public\/)/.test(url);
}

export class BaseClient {
  protected readonly client: AxiosInstance;
  public readonly tokenStorage = tokenStorage;

  constructor(baseURL = "/api") {
    this.client = axios.create({ baseURL, timeout: 30000 });
    this.client.interceptors.request.use(async (config) => {
      if (/^(?:[a-z][a-z0-9+.-]*:|[/\\]{2})/i.test(config.url?.trim() ?? "")) {
        throw new Error("Required a relative API path");
      }
      config.baseURL = baseURL;
      if (typeof window === "undefined") {
        const host = await requestHost();
        if (host) config.headers.set("Host", host);
        config.maxRedirects = 0;
        return config;
      }
      if (isPublic(config.url)) return config;
      this.tokenStorage.assertCurrentSession();
      const request: SessionRequest = config;
      const sessionId = this.tokenStorage.getSessionId();
      if (request.retried && request.sessionId !== sessionId)
        throw new Error("Сессия изменилась");
      request.sessionId = sessionId;
      let access = this.tokenStorage.getAccessToken();
      const refresh = this.tokenStorage.getRefreshToken();
      if (!access && refresh)
        access = (await this.rotate(refresh)).access_token;
      if (sessionId !== this.tokenStorage.getSessionId())
        throw new Error("Сессия изменилась");
      if (access) config.headers.Authorization = `Bearer ${access}`;
      return config;
    });

    this.client.interceptors.response.use(
      (response) => {
        const request: SessionRequest = response.config;
        if (
          request.sessionId !== undefined &&
          request.sessionId !== this.tokenStorage.getSessionId()
        )
          throw new Error("Сессия изменилась");
        return response;
      },
      async (error) => {
        if (
          !axios.isAxiosError(error) ||
          error.response?.status !== 401 ||
          !error.config ||
          isPublic(error.config.url)
        )
          throw error;
        const request: SessionRequest = error.config;
        const refresh = this.tokenStorage.getRefreshToken();
        const access = this.tokenStorage.getAccessToken();
        if (!request.headers.Authorization || typeof window === "undefined")
          throw error;
        if (request.sessionId !== this.tokenStorage.getSessionId()) throw error;
        if (request.headers.Authorization === `Bearer ${access}` || !access) {
          if (request.retried || !refresh) {
            this.clearTokens();
            throw error;
          }
          await this.rotate(refresh);
        }
        if (request.retried) throw error;
        request.retried = true;
        return this.client.request(request);
      },
    );
  }

  protected rotate(refresh: string) {
    return rotateTokens(this.client, this.tokenStorage, refresh);
  }

  async request<T>(config: AxiosRequestConfig): Promise<T> {
    return (await this.client.request<T>(config)).data;
  }

  public setTokens(tokens: TokenPair): void {
    this.tokenStorage.setTokens(tokens, true);
  }

  public clearTokens(): void {
    this.tokenStorage.clearTokens();
  }

  public isAuthenticated(): boolean {
    return !!(
      this.tokenStorage.getAccessToken() || this.tokenStorage.getRefreshToken()
    );
  }

  protected async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response: AxiosResponse<T> = await this.client.get(url, config);
    return response.data;
  }

  protected async post<TRequest, TResponse>(
    url: string,
    data?: TRequest,
    config?: AxiosRequestConfig,
  ): Promise<TResponse> {
    const response: AxiosResponse<TResponse> = await this.client.post(
      url,
      data,
      config,
    );
    return response.data;
  }

  protected async put<TRequest, TResponse>(
    url: string,
    data?: TRequest,
    config?: AxiosRequestConfig,
  ): Promise<TResponse> {
    const response: AxiosResponse<TResponse> = await this.client.put(
      url,
      data,
      config,
    );
    return response.data;
  }

  protected async patch<TRequest, TResponse>(
    url: string,
    data?: TRequest,
    config?: AxiosRequestConfig,
  ): Promise<TResponse> {
    const response: AxiosResponse<TResponse> = await this.client.patch(
      url,
      data,
      config,
    );
    return response.data;
  }

  protected async delete<T>(
    url: string,
    config?: AxiosRequestConfig,
  ): Promise<T> {
    const response: AxiosResponse<T> = await this.client.delete(url, config);
    return response.data;
  }
}
