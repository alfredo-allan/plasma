import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/mock-api/jwt";
import { mockDisabledResponse } from "@/lib/mock-api/http";

/** MOCK de `POST /api/v1/auth/logout` - sem exigir token, só apaga o cookie */
export async function POST() {
  const disabled = mockDisabledResponse();
  if (disabled) return disabled;

  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
