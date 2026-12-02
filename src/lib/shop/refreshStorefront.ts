/**
 * Chamado pelo painel depois de salvar produto, estoque ou disponibilidade:
 * pede pro Next descartar o cache do catálogo (`/api/revalidate`). Falha
 * aqui não desfaz nada - no pior caso a vitrine atualiza em até 60s.
 */
export async function refreshStorefront(): Promise<void> {
  try {
    await fetch("/api/revalidate", { method: "POST", credentials: "same-origin" });
  } catch {
    /* sem rede: o cache de 60s resolve sozinho */
  }
}
