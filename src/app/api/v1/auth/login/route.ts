import { NextResponse } from "next/server";
import { buildSessionTokens, setSessionCookie } from "@/lib/mock-api/jwt";
import { checkPassword, findUserByEmail, toPublicDict } from "@/lib/mock-api/store";
import {
  clientIp,
  jsonError,
  mockDisabledResponse,
  rateLimit,
  readJson,
  validateFields,
} from "@/lib/mock-api/http";

/** MOCK de `POST /api/v1/auth/login` (Flask: `app/auth/__init__.py`) */
export async function POST(request: Request) {
  const disabled = mockDisabledResponse();
  if (disabled) return disabled;

  // 10 por minuto por IP, igual ao Flask
  if (!rateLimit(`login:${clientIp(request)}`, 10, 60_000)) {
    return jsonError("Muitas tentativas. Espere um minuto e tente de novo.", "rate_limited", 429);
  }

  const body = await readJson(request);
  const details = validateFields(body, {
    email: { required: true, email: true },
    password: { required: true, min: 1, max: 128 },
  });
  if (details) return jsonError("Dados inválidos.", "validation_error", 400, details);

  const user = findUserByEmail(String(body.email));
  // mesma mensagem pra "não existe" e "senha errada"
  if (!user || !checkPassword(String(body.password), user.passwordHash)) {
    return jsonError("E-mail ou senha inválidos.", "invalid_credentials", 401);
  }

  const { jwt, csrfToken } = await buildSessionTokens(user);
  const response = NextResponse.json({ token: jwt, csrfToken, user: toPublicDict(user) });
  setSessionCookie(response, jwt);
  return response;
}
