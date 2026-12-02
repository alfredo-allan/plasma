/**
 * Só aceita caminhos INTERNOS em `?from=` (começa com "/" e não com "//"),
 * pra o login não virar um redirecionador aberto pra sites de fora.
 */
export function safeRedirect(from: string | null | undefined): string | null {
  if (!from || !from.startsWith("/") || from.startsWith("//") || from.startsWith("/\\")) return null;
  return from;
}

/**
 * Pra onde ir depois do login (ou ao abrir /login já logado). Um cliente
 * nunca é mandado pra `/admin` - o middleware o devolveria pro login, que o
 * mandaria de volta... (loop). Nesse caso vai pra `/conta`.
 */
export function destinationFor(from: string | null, isAdmin: boolean): string {
  const isAdminRoute = from !== null && (from + "/").startsWith("/admin/");
  if (from && (!isAdminRoute || isAdmin)) return from;
  return isAdmin ? "/admin" : "/conta";
}
