import { Server } from "lucide-react";

/**
 * Aviso mostrado quando uma tela depende do backend Flask (`plasma-api`) e
 * a loja está rodando só com o backend mock do front (que cobre login).
 * Em produção isso nunca deveria aparecer.
 */
export function BackendRequired({ feature }: { feature: string }) {
  return (
    <div className="flex flex-col items-start gap-3 border-2 border-dashed border-zinc-400 bg-white/60 p-6 text-sm text-zinc-700">
      <Server className="size-6 text-zinc-500" />
      <p>
        <strong>{feature}</strong> precisa do backend da loja rodando.
      </p>
      <p className="text-xs text-zinc-500">
        Suba o <code>plasma-api</code> e defina <code>FLASK_API_URL</code> no <code>.env.local</code> (ver README do
        backend).
      </p>
    </div>
  );
}

/**
 * 404 SEM `code` = a rota nem existe (rodando só com o mock do front, que
 * cobre login). O Flask sempre manda `{ error, code }` - um 404 dele (ex.:
 * pedido não encontrado) tem `code` e é tratado pela própria tela.
 */
export function isBackendMissing(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { status?: number; code?: string };
  return e.status === 404 && !e.code;
}
