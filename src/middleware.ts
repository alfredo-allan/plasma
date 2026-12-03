import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifySessionToken, SESSION_COOKIE } from "@/lib/session";

/**
 * Dois trabalhos, ambos no servidor (Edge), antes de qualquer rota:
 *
 * 1. Portão REAL de `/admin` (portado do `src/proxy.ts` do Scathon - lá é
 *    `proxy.ts` porque é Next 16; aqui, Next 15, o nome ainda é
 *    `middleware.ts`). Só confere o cookie ASSINADO `plasma_session` (ver
 *    `@/lib/session`) - nunca o `plasma:session` do localStorage, que
 *    qualquer um edita.
 *
 * 2. Carimbo de proxy em `/api/v1/*` e `/media/*` (repassados pro Flask pelo
 *    rewrite do `next.config.ts`): manda `X-Plasma-Proxy` com o segredo
 *    `PROXY_SHARED_SECRET`. É assim que a API sabe que a chamada passou pela
 *    Vercel e pode confiar no IP do visitante que a Vercel informou - quem
 *    chama a API direto não tem o segredo e é identificado pelo IP real
 *    (ver `app/proxy_trust.py` na API). Sem a variável, não faz nada.
 */
const PROXY_HEADER = "x-plasma-proxy";

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;

  if (path.startsWith("/api/v1/") || path.startsWith("/media/")) {
    const secret = process.env.PROXY_SHARED_SECRET;
    const headers = new Headers(request.headers);
    // nunca repassa um carimbo vindo do navegador
    headers.delete(PROXY_HEADER);
    if (secret) headers.set(PROXY_HEADER, secret);
    return NextResponse.next({ request: { headers } });
  }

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
  matcher: ["/admin/:path*", "/api/v1/:path*", "/media/:path*"],
};
