import { NextResponse } from "next/server";

/** Mesmo formato de erro do Flask: `{ error, code, details? }` */
export function jsonError(
  error: string,
  code: string,
  status: number,
  details?: Record<string, string[]>,
) {
  return NextResponse.json(details ? { error, code, details } : { error, code }, { status });
}

/**
 * O backend mock NUNCA deve responder em produção por acidente (ele tem
 * contas de teste com senha conhecida). Em produção, sem `FLASK_API_URL`
 * configurada, as rotas devolvem 503 - a não ser que alguém ligue o mock de
 * propósito com `MOCK_API_ENABLED=true` (ex.: um deploy de demonstração).
 */
export function mockDisabledResponse() {
  if (process.env.NODE_ENV !== "production") return null;
  if (process.env.MOCK_API_ENABLED === "true") return null;
  return jsonError(
    "Backend não configurado. Defina FLASK_API_URL (ver .env.example).",
    "backend_not_configured",
    503,
  );
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

// --- rate limit simples em memória (o Flask usa Flask-Limiter) ------------

const buckets = new Map<string, number[]>();

/** `true` se ainda pode; `false` se estourou `limit` chamadas em `windowMs` */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return false;
  }
  hits.push(now);
  buckets.set(key, hits);
  return true;
}

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

// --- validação (espelha os schemas Marshmallow do Flask) -------------------

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateFields(
  body: Record<string, unknown>,
  rules: Record<string, { required?: boolean; email?: boolean; min?: number; max?: number; nullable?: boolean }>,
): Record<string, string[]> | null {
  const errors: Record<string, string[]> = {};
  for (const [field, rule] of Object.entries(rules)) {
    const value = body[field];
    if (value === undefined) {
      if (rule.required) errors[field] = ["Campo obrigatório."];
      continue;
    }
    if (value === null) {
      if (!rule.nullable) errors[field] = ["Campo não pode ser nulo."];
      continue;
    }
    if (typeof value !== "string") {
      errors[field] = ["Precisa ser texto."];
      continue;
    }
    if (rule.email && !EMAIL_RE.test(value.trim())) errors[field] = ["E-mail inválido."];
    else if (rule.min !== undefined && value.trim().length < rule.min)
      errors[field] = [`Mínimo de ${rule.min} caracteres.`];
    else if (rule.max !== undefined && value.length > rule.max)
      errors[field] = [`Máximo de ${rule.max} caracteres.`];
  }
  return Object.keys(errors).length ? errors : null;
}
