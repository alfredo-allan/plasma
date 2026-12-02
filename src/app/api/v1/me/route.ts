import { NextResponse } from "next/server";
import { requireUser } from "@/lib/mock-api/jwt";
import { toPublicDict } from "@/lib/mock-api/store";
import { jsonError, mockDisabledResponse, readJson, validateFields } from "@/lib/mock-api/http";

/**
 * MOCK de `PATCH /api/v1/me` - nome, telefone, cidade e estado. (E-mail,
 * senha e foto têm rotas próprias no Flask - entram quando o SMTP existir.)
 */
export async function PATCH(request: Request) {
  const disabled = mockDisabledResponse();
  if (disabled) return disabled;

  const { user, error } = await requireUser(request);
  if (error) return error;

  const body = await readJson(request);
  const details = validateFields(body, {
    displayName: { min: 1, max: 120 },
    phone: { max: 20, nullable: true },
    city: { max: 80, nullable: true },
    state: { max: 2, nullable: true },
  });
  if (details) return jsonError("Dados inválidos.", "validation_error", 400, details);

  const clean = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  if (typeof body.displayName === "string") user.displayName = body.displayName.trim();
  if ("phone" in body) user.phone = clean(body.phone);
  if ("city" in body) user.city = clean(body.city);
  if ("state" in body) user.state = clean(body.state)?.toUpperCase() ?? null;

  return NextResponse.json({ user: toPublicDict(user) });
}
