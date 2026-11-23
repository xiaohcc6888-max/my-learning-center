import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/api/")) return NextResponse.next();

  // Public assets must never enter auth redirects. A redirected media request
  // returns HTML, which makes the browser report the MP4/MP3 as unplayable.
  if (/\.[a-z0-9]+$/i.test(pathname)) {
    return NextResponse.next();
  }

  const publicPaths = ["/", "/login", "/register"];
  const isPublicPath = publicPaths.some((p) => pathname === p || pathname.startsWith("/api/auth/"));
  if (isPublicPath) return NextResponse.next();

  const sessionCookie = request.cookies.get("better-auth.session_token")?.value || request.cookies.get("session_token")?.value;
  const bearerToken = request.headers.get("authorization");
  if (!sessionCookie && !bearerToken) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    const response = NextResponse.redirect(loginUrl);
    response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
    response.headers.set("Vary", "Cookie");
    return response;
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    // api/agent/cron 放行：该接口由 cron 无人值守调用，内部用 CRON_SECRET Bearer 鉴权
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\..*|uploads|api/agent/cron).*)",
  ],
};
