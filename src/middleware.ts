import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifySessionToken, SESSION_COOKIE } from "@/lib/session";

/**
 * Portão REAL de `/admin`, no servidor (portado do `src/proxy.ts` do
 * Scathon - lá é `proxy.ts` porque é Next 16; aqui, Next 15, o nome ainda é
 * `middleware.ts`). Roda antes de qualquer rota `/admin` renderizar, tanto
 * em carregamento direto quanto em navegação por <Link>.
 *
 * Só confere o cookie ASSINADO `plasma_session` (ver `@/lib/session`) -
 * nunca o `plasma:session` do localStorage, que qualquer um edita.
 */
export async function middleware(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE.name)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session || session.role !== "admin") {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("from", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
