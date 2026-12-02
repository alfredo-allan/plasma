import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { revalidateTag } from "next/cache";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";
import { CATALOG_CACHE_TAG } from "@/lib/shop/flask";

/**
 * Joga fora o cache do catálogo (vitrine, categorias, página de produto)
 * pra mudança do painel aparecer na hora. Só admin: confere o mesmo cookie
 * assinado que protege `/admin` - um visitante não consegue ficar limpando
 * o cache (e forçando o servidor a rebuscar tudo no Flask).
 */
export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE.name)?.value;
  const session = token ? await verifySessionToken(token) : null;
  if (session?.role !== "admin") {
    return NextResponse.json({ ok: false }, { status: 403 });
  }
  revalidateTag(CATALOG_CACHE_TAG);
  return NextResponse.json({ ok: true });
}
