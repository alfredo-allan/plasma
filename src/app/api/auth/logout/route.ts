import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/session";

/** Apaga o cookie assinado de `/admin` - chamado pelo `logout()` do <AuthContext/> */
export async function POST() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE.name);
  return NextResponse.json({ ok: true });
}
