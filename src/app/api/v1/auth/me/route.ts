import { NextResponse } from "next/server";
import { requireUser } from "@/lib/mock-api/jwt";
import { toPublicDict } from "@/lib/mock-api/store";
import { mockDisabledResponse } from "@/lib/mock-api/http";

/** MOCK de `GET /api/v1/auth/me` - aceita cookie OU `Authorization: Bearer` */
export async function GET(request: Request) {
  const disabled = mockDisabledResponse();
  if (disabled) return disabled;

  const { user, error } = await requireUser(request);
  if (error) return error;
  return NextResponse.json({ user: toPublicDict(user) });
}
