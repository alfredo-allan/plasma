import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSessionToken, SESSION_COOKIE } from "@/lib/session";

interface BackendMeResponse {
  user?: { email?: unknown; role?: unknown; displayName?: unknown };
}

/**
 * Abre o cookie assinado que o `src/middleware.ts` confere em `/admin`
 * (portado do Scathon). Chamado pelo <LoginView/> logo depois de um login
 * bem-sucedido na API, com o JWT que aquela resposta devolveu.
 *
 * NUNCA confia em `role`/`email` mandados pelo cliente: re-verifica o JWT
 * servidor-a-servidor no próprio backend (`GET /api/v1/auth/me` com
 * `Authorization: Bearer`). Quem editar o localStorage pra "virar admin"
 * não ganha nada aqui - só um token que o backend reconhece como de uma
 * conta admin abre o cookie de admin.
 */
function backendUrl(request: Request): string {
  const flask = process.env.FLASK_API_URL?.replace(/\/+$/, "");
  // sem Flask: o backend mock deste mesmo app
  return flask ?? new URL("/api/v1", request.url).toString();
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, reason: "invalid_body" }, { status: 400 });
  }

  const { token } = (body ?? {}) as { token?: unknown };
  if (typeof token !== "string" || token.length === 0) {
    return NextResponse.json({ ok: false, reason: "invalid_body" }, { status: 400 });
  }

  let backendUser: BackendMeResponse["user"] | null = null;
  try {
    const response = await fetch(`${backendUrl(request)}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (response.ok) backendUser = ((await response.json()) as BackendMeResponse).user ?? null;
  } catch {
    // backend fora do ar: sem cookie de admin (a sessão de UI segue valendo)
  }

  if (
    !backendUser ||
    typeof backendUser.email !== "string" ||
    typeof backendUser.displayName !== "string" ||
    (backendUser.role !== "admin" && backendUser.role !== "customer")
  ) {
    return NextResponse.json({ ok: false, reason: "token_not_verified" });
  }

  const role = backendUser.role;
  const sessionToken = await createSessionToken({
    email: backendUser.email,
    role,
    displayName: backendUser.displayName,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE.name, sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_COOKIE.maxAge,
  });

  return NextResponse.json({ ok: true, role });
}
