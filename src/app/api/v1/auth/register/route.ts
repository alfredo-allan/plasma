import { NextResponse } from "next/server";
import { buildSessionTokens, setSessionCookie } from "@/lib/mock-api/jwt";
import { createCustomer, findUserByEmail, toPublicDict } from "@/lib/mock-api/store";
import {
  clientIp,
  jsonError,
  mockDisabledResponse,
  rateLimit,
  readJson,
  validateFields,
} from "@/lib/mock-api/http";

/**
 * MOCK de `POST /api/v1/auth/register`. Sempre cria `role: "customer"` -
 * um `role` mandado no corpo é ignorado (igual ao `RegisterSchema` do Flask).
 */
export async function POST(request: Request) {
  const disabled = mockDisabledResponse();
  if (disabled) return disabled;

  if (!rateLimit(`register:${clientIp(request)}`, 10, 60 * 60_000)) {
    return jsonError("Muitos cadastros deste endereço. Tente mais tarde.", "rate_limited", 429);
  }

  const body = await readJson(request);
  const details = validateFields(body, {
    email: { required: true, email: true },
    password: { required: true, min: 8, max: 128 },
    displayName: { required: true, min: 1, max: 120 },
  });
  if (details) return jsonError("Dados inválidos.", "validation_error", 400, details);

  if (findUserByEmail(String(body.email))) {
    return jsonError("Já existe uma conta com esse e-mail.", "email_taken", 409);
  }

  const user = createCustomer({
    email: String(body.email),
    displayName: String(body.displayName),
    password: String(body.password),
  });

  const { jwt, csrfToken } = await buildSessionTokens(user);
  const response = NextResponse.json({ token: jwt, csrfToken, user: toPublicDict(user) }, { status: 201 });
  setSessionCookie(response, jwt);
  return response;
}
