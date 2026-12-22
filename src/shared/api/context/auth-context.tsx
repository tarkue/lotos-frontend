"use client";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
} from "react";
import axios from "axios";
import { api } from "..";
import { subscribeToSessionChange } from "../utils/cookie-store";
import { deleteClientSideCookie, setCookie } from "../../libs/cookie";
import { useQueryClient } from "@tanstack/react-query";
import {
  LoginRequestDTO,
  RegisterRequestDTO,
  UserResponseDTO,
} from "../dto/auth.dto";
import { RoleType } from "../enum/role-type.enum";

interface AuthState {
  sessionError?: boolean;
  isAuthenticated?: boolean;
  role?: RoleType;
  isLoading: boolean;
  user: UserResponseDTO | null;
}

type AuthAction =
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "SET_AUTH"; payload: { user: UserResponseDTO } }
  | { type: "CLEAR_AUTH"; retry?: boolean }
  | { type: "SET_ERROR" };

const authReducer = (state: AuthState, action: AuthAction): AuthState => {
  switch (action.type) {
    case "SET_LOADING":
      return { ...state, isLoading: action.payload };
    case "SET_AUTH":
      return {
        isAuthenticated: true,
        isLoading: false,
        role: action.payload.user.role_id,
        user: action.payload.user,
      };
    case "CLEAR_AUTH":
      return {
        sessionError: action.retry,
        role: undefined,
        isAuthenticated: false,
        isLoading: false,
        user: null,
      };
    case "SET_ERROR":
      return { ...state, isLoading: false };
    default:
      return state;
  }
};

interface AuthContextType extends AuthState {
  login: (data: LoginRequestDTO) => Promise<void>;
  register: (data: RegisterRequestDTO) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  checkAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(authReducer, {
    isAuthenticated: undefined,
    isLoading: true,
    user: null,
    role: undefined,
  });

  const cache = useQueryClient();
  const revision = useRef(0);
  const clear = useCallback(
    (retry = false) => {
      revision.current++;
      cache.clear();
      deleteClientSideCookie("role");
      dispatch({ type: "CLEAR_AUTH", retry });
    },
    [cache],
  );

  const checkAuth = useCallback(async () => {
    const current = ++revision.current;
    dispatch({ type: "SET_LOADING", payload: true });
    const session = api.auth.tokenStorage.getSessionId();
    const sameLogin = () => session === api.auth.tokenStorage.getSessionId();
    if (!api.isAuthenticated()) {
      deleteClientSideCookie("role");
      dispatch({ type: "CLEAR_AUTH" });
      return;
    }
    try {
      const user = await api.users.getMyProfile();
      if (current !== revision.current || !sameLogin())
        throw new Error("Сессия изменилась");
      setCookie("role", String(user.role_id), {
        expires: 7,
        sameSite: "Strict",
      });
      dispatch({ type: "SET_AUTH", payload: { user } });
    } catch (error) {
      if (current === revision.current) {
        if (sameLogin()) {
          const status = axios.isAxiosError(error)
            ? error.response?.status
            : undefined;
          clear(
            axios.isAxiosError(error) &&
              api.isAuthenticated() &&
              (!status || status >= 500 || status === 429),
          );
        } else dispatch({ type: "CLEAR_AUTH" });
      }
      throw error;
    }
  }, [clear]);

  const login = useCallback(
    async (data: LoginRequestDTO) => {
      const tokens = await api.auth.login(data);
      cache.clear();
      deleteClientSideCookie("role");
      api.setTokens(tokens);
      await checkAuth();
    },
    [checkAuth, cache],
  );

  const register = useCallback(
    async (data: RegisterRequestDTO) => {
      try {
        dispatch({ type: "SET_LOADING", payload: true });
        await api.auth.register(data);
        await login({ email: data.email, password: data.password });
      } catch (error) {
        dispatch({ type: "SET_ERROR" });
        throw error;
      }
    },
    [login],
  );

  const logout = useCallback(async () => {
    const refresh_token = api.auth.tokenStorage.getRefreshToken();
    if (!refresh_token) return api.clearTokens();
    // Local logout is immediate, even if the server is unreachable.
    void api.auth.logout({ refresh_token }).catch(() => undefined);
  }, []);

  const refresh = useCallback(async () => {
    const refresh_token = api.auth.tokenStorage.getRefreshToken();
    if (refresh_token) await api.auth.forceRefreshToken({ refresh_token });
    await checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    const unsubscribe = subscribeToSessionChange(() => {
      cache.clear();
      location.reload();
    });
    const onLogout = () => clear();
    window.addEventListener("lotos:logout", onLogout);
    void checkAuth().catch(() => undefined);
    const invalidate = () => {
      revision.current++;
    };
    return () => {
      invalidate();
      unsubscribe?.();
      window.removeEventListener("lotos:logout", onLogout);
    };
  }, [cache, checkAuth, clear]);

  const value = {
    ...state,
    login,
    register,
    logout,
    refresh,
    checkAuth,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
