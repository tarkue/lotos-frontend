import { NextRequest, NextResponse } from "next/server";

// Rendering a Server Component cannot write the new, single-use refresh cookie.
// Keep the requested URL and let the browser restore its session first.
export function proxy(request: NextRequest) {
  if (
    request.method !== "GET" ||
    request.cookies.get("access_token")?.value ||
    !request.cookies.get("refresh_token")?.value
  )
    return NextResponse.next();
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
