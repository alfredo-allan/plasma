import { SignJWT } from "jose/jwt/sign";
import { jwtVerify } from "jose/jwt/verify";
import type { JWTPayload } from "jose";
import type { UserRole } from "@/types/user";

/**
 * Sessão do LADO DO NEXT (portada do Scathon): um cookie httpOnly assinado
 * (`plasma_session`) que o `src/middleware.ts` confere antes de deixar
 * qualquer requisição chegar em `/admin`. Diferente do valor que o
 * <AuthContext/> guarda no localStorage (estado de UI, editável no
 * devtools), este é assinado com um segredo que só o servidor conhece -
 * nada no navegador consegue forjar um.
 *
 * Usa só `jose` (Web Crypto), então funciona no runtime Edge do middleware.
 */

const SESSION_COOKIE_NAME = "plasma_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12h, igual ao JWT do backend

let cachedSecretKey: Uint8Array | null = null;

function getSecretKey(): Uint8Array {
  if (cachedSecretKey) return cachedSecretKey;

  const configured = process.env.SESSION_SECRET;
  if (configured && configured.trim().length > 0) {
    cachedSecretKey = new TextEncoder().encode(configured);
    return cachedSecretKey;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET não está configurada. Defina essa variável de ambiente " +
        "(Vercel: Project Settings -> Environment Variables) - ver .env.example.",
    );
  }

  // Só desenvolvimento: um checkout novo roda sem configurar nada.
  cachedSecretKey = new TextEncoder().encode("dev-only-insecure-secret-do-not-use-in-production-plasma");
  return cachedSecretKey;
}

export interface SessionPayload extends JWTPayload {
  email: string;
  role: UserRole;
  displayName: string;
}

export async function createSessionToken(payload: {
  email: string;
  role: UserRole;
  displayName: string;
}): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.email === "string" &&
      typeof payload.displayName === "string" &&
      (payload.role === "admin" || payload.role === "customer")
    ) {
      return payload as SessionPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export const SESSION_COOKIE = {
  name: SESSION_COOKIE_NAME,
  maxAge: SESSION_TTL_SECONDS,
} as const;
