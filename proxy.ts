import axios from "axios";
import { NextRequest, NextResponse } from "next/server";

// Rendering a Server Component cannot write the new, single-use refresh cookie.
// Keep the requested URL and let the browser restore its session first.
export async function proxy(request: NextRequest) {
  if (request.method !== "GET" || !request.cookies.get("refresh_token")?.value)
    return NextResponse.next();
  const access = request.cookies.get("access_token")?.value;
  if (access) {
    const baseURL = process.env.SERVER_API_URL || process.env.NEXT_PUBLIC_API;
    if (!baseURL || !/^https?:\/\//.test(baseURL)) return NextResponse.next();
    try {
      await axios.get("/users/profile", {
        baseURL,
        timeout: 5000,
        maxRedirects: 0,
        headers: {
          Host: request.headers.get("host"),
          Authorization: `Bearer ${access}`,
        },
      });
      return NextResponse.next();
    } catch (error) {
      if (!axios.isAxiosError(error) || error.response?.status !== 401)
        return NextResponse.next();
    }
  }
  const destination = request.nextUrl.clone();
  destination.pathname = "/restore-session";
  return NextResponse.rewrite(destination);
}

export const config = {
  matcher: [
    "/catalog/:path*",
    "/admin/:path*",
    "/profile/:path*",
    "/progress/:path*",
  ],
};
