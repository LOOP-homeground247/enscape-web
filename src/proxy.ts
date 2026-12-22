import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyWebToken } from "@/lib/web/jwt";
import { AUTH_COOKIE } from "@/lib/web/types";

const publicPaths = new Set(["/login"]);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(AUTH_COOKIE)?.value;
  const payload = token ? await verifyWebToken(token) : null;
  const isPublic = publicPaths.has(pathname);

  if (!payload && !isPublic) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    return NextResponse.redirect(loginUrl);
  }

  if (payload && isPublic) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = payload.admin ? "/dashboard" : "/mine";
    homeUrl.search = "";
    return NextResponse.redirect(homeUrl);
  }

  if (payload && pathname === "/") {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = payload.admin ? "/dashboard" : "/mine";
    return NextResponse.redirect(homeUrl);
  }

  const adminOnly =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/jobs") ||
    pathname.startsWith("/analysis") ||
    pathname.startsWith("/erp") ||
    pathname.startsWith("/verify") ||
    pathname.startsWith("/people");

  if (payload && !payload.admin && adminOnly) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = "/mine";
    homeUrl.search = "";
    return NextResponse.redirect(homeUrl);
  }

  if (payload?.admin && pathname.startsWith("/mine")) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = "/dashboard";
    homeUrl.search = "";
    return NextResponse.redirect(homeUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|.*\\..*).*)"],
};
