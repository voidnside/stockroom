import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic auth redirects: only checks that a session cookie exists.
 * The real (expired/invalid token) check happens in each page via
 * `getCurrentUser()` — Proxy must not become the authorization layer.
 */
const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];
const PROTECTED = ["/dashboard", "/products", "/suppliers", "/workspaces"];
const AUTH_ONLY = ["/login", "/register"];

function matches(pathname: string, routes: string[]): boolean {
  return routes.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const signedIn = SESSION_COOKIES.some((name) => request.cookies.has(name));

  if (matches(pathname, PROTECTED) && !signedIn) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (matches(pathname, AUTH_ONLY) && signedIn) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/products/:path*",
    "/suppliers/:path*",
    "/workspaces/:path*",
    "/login",
    "/register",
  ],
};
