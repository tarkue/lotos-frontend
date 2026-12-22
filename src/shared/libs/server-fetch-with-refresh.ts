import axios from "axios";
import { redirect } from "next/navigation";
import { Endpoint } from "../models/endpoint-enum";
import { cookies } from "next/headers";
import { GetTokenPairFromCookieOrThrow } from "./cookie";

export async function sfwr<R, T extends unknown[]>(
  fn: (...args: [...T, { accessToken?: string }?]) => Promise<R>,
  ...args: T
): Promise<R> {
  const cookieStore = await cookies();
  const tokenPair = GetTokenPairFromCookieOrThrow(cookieStore);

  // Server Components cannot persist a rotated token pair in the browser.
  // Never consume a single-use refresh token during rendering.
  if (!tokenPair.access_token) throw new Error("Нет токена доступа");
  return fn(...args, { accessToken: tokenPair.access_token });
}

// The API decides permissions. Only a confirmed denial renders the restricted state.
export async function loadRestrictedPage<T>(
  load: () => Promise<T>,
): Promise<T | null> {
  if (!(await cookies()).get("access_token")?.value) redirect(Endpoint.LOGIN);
  try {
    return await load();
  } catch (error) {
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 401)
        redirect(Endpoint.LOGIN + "?reason=session");
      if (error.response?.status === 403) return null;
    }
    throw error;
  }
}
