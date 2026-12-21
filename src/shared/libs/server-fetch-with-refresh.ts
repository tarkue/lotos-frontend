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
