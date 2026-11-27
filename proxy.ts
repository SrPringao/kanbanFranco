import { NextResponse, type NextRequest } from "next/server";
import { matchSecret, readSession, SESSION_COOKIE } from "@/lib/session";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/api/auth/login") return NextResponse.next();

  const header = request.headers.get("authorization");
  const apiToken = process.env.API_TOKEN;
  if (header?.startsWith("Bearer ") && apiToken) {
    const given = header.slice("Bearer ".length).trim();
    if (await matchSecret(given, apiToken)) return NextResponse.next();
  }

  const signedIn = await readSession(
    process.env.AUTH_SECRET ?? "",
    request.cookies.get(SESSION_COOKIE)?.value,
  );

  if (signedIn) {
    if (pathname === "/login") return NextResponse.redirect(new URL("/", request.url));
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "No autorizado" },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
  }
  if (pathname === "/login") return NextResponse.next();
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.svg$).*)"],
};
