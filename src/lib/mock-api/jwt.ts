import { randomBytes, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { NextResponse } from "next/server";
import { findUserById, type MockUserRow } from "./store";
import { jsonError } from "./http";

/**
 * Port de `app/auth/jwt_utils.py` do Flask (Scathon) pro backend mock:
 *  1. JWT de verdade num cookie httpOnly (`plasma_access_token`);
 *  2. CSRF embutido como claim `csrf` no próprio JWT e devolvido UMA vez no
 *     corpo (`csrfToken`) - o front manda de volta em `X-CSRF-Token`;
 *  3. `tv` (token_version) conferido a cada chamada.
 *
 * Diferença deliberada: `SameSite=Lax` em vez de `None` - aqui o cookie é
 * first-party (a API é servida pelo mesmo domínio da loja, ver
 * `src/lib/apiClient.ts`), que é exatamente o que mantém o Safari feliz.
 */

const JWT_TTL_SECONDS = 12 * 60 * 60;
export const ACCESS_COOKIE_NAME = "plasma_access_token";
const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function secretKey(): Uint8Array {
  const configured = process.env.MOCK_JWT_SECRET;
  return new TextEncoder().encode(
    configured && configured.trim() ? configured : "dev-only-plasma-mock-jwt-secret",
  );
}

interface TokenPayload extends JWTPayload {
  sub: string;
  role: string;
  tv: number;
  csrf: string;
}

export async function buildSessionTokens(user: MockUserRow): Promise<{ jwt: string; csrfToken: string }> {
  const csrfToken = randomBytes(32).toString("base64url");
  const jwt = await new SignJWT({ role: user.role, tv: user.tokenVersion, csrf: csrfToken })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime(`${JWT_TTL_SECONDS}s`)
    .sign(secretKey());
  return { jwt, csrfToken };
}

export function setSessionCookie(response: NextResponse, jwt: string) {
  response.cookies.set(ACCESS_COOKIE_NAME, jwt, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: JWT_TTL_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(ACCESS_COOKIE_NAME, "", { path: "/", maxAge: 0 });
}

function extractToken(request: Request): { token: string | null; source: "header" | "cookie" } {
  const auth = request.headers.get("authorization") ?? "";
  if (auth.startsWith("Bearer ")) return { token: auth.slice(7).trim() || null, source: "header" };
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.split(/;\s*/).find((c) => c.startsWith(`${ACCESS_COOKIE_NAME}=`));
  return { token: match ? decodeURIComponent(match.split("=").slice(1).join("=")) : null, source: "cookie" };
}

function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/**
 * Equivale ao decorator `@token_required`: devolve o usuário autenticado ou
 * uma resposta de erro pronta (401/403) com os mesmos `code`s do Flask.
 */
export async function requireUser(
  request: Request,
): Promise<{ user: MockUserRow; error?: never } | { user?: never; error: NextResponse }> {
  const { token, source } = extractToken(request);
  if (!token) return { error: jsonError("Token ausente.", "unauthenticated", 401) };

  let payload: TokenPayload;
  try {
    ({ payload } = (await jwtVerify(token, secretKey())) as { payload: TokenPayload });
  } catch (err) {
    const expired = (err as { code?: string })?.code === "ERR_JWT_EXPIRED";
    return {
      error: expired
        ? jsonError("Token expirado.", "token_expired", 401)
        : jsonError("Token inválido.", "invalid_token", 401),
    };
  }

  const user = findUserById(Number(payload.sub));
  if (!user) return { error: jsonError("Usuário não encontrado.", "unauthenticated", 401) };

  if (payload.tv !== user.tokenVersion) {
    return { error: jsonError("Sessão encerrada (senha alterada). Entre de novo.", "token_invalidated", 401) };
  }

  // CSRF só pra quem autenticou por COOKIE, e só em método que muda dado
  if (source === "cookie" && MUTATING.has(request.method)) {
    const sent = request.headers.get("x-csrf-token");
    if (!payload.csrf || !sent || !safeEqual(sent, payload.csrf)) {
      return { error: jsonError("CSRF inválido - token ausente ou não confere.", "csrf_failed", 403) };
    }
  }

  return { user };
}
