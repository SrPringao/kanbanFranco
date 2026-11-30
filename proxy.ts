import { NextResponse, type NextRequest } from "next/server";
import { hasValidBearer, readSession, SESSION_COOKIE, sessionSecret } from "@/lib/session";

// Rutas que validan su propio Bearer o que deben ser públicas.
const PUBLIC = new Set(["/login", "/api/auth/login", "/api/mcp"]);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const signedIn = await readSession(sessionSecret(), request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === "/login" && signedIn) return NextResponse.redirect(new URL("/", request.url));
  if (PUBLIC.has(pathname) || signedIn) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    if (await hasValidBearer(request.headers.get("authorization"))) return NextResponse.next();
    return NextResponse.json({ error: "No autorizado" }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  // Manifest, service worker e íconos van sin sesión: iOS y Android los piden sin cookie
  // al instalar la app; si se redirigen a /login, el teléfono la guarda como página web.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|.*\\.(?:svg|png|ico|webmanifest)$).*)",
  ],
};
