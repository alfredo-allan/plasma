import { apiFetch } from "../apiClient";

/**
 * "Avise-me quando chegar" - `POST /api/v1/waitlist` (plasma-api,
 * `app/catalog/__init__.py`). Vale pra produto "Em breve" e pra produto
 * esgotado. Logado: o backend usa SEMPRE o e-mail da conta (ignora o que
 * vier aqui). Visitante: `email` é obrigatório.
 *
 * O e-mail de "chegou!" sai sozinho quando o produto vira comprável
 * (admin troca "Em breve" -> "Em estoque" com saldo, ou repõe um esgotado).
 */
export interface WaitlistEntry {
  id: number;
  productId: string;
  productTitle: string | null;
  email: string;
  name: string | null;
  size: string | null;
  hasAccount: boolean;
  createdAt: string;
}

export async function joinWaitlist(
  input: { productId: string; email?: string; name?: string; size?: string | null },
  token?: string | null,
): Promise<{ entry: WaitlistEntry; alreadyRegistered: boolean }> {
  return apiFetch("/waitlist", { method: "POST", body: input, token });
}

/** Ids dos produtos em que o cliente logado já pediu aviso (fonte: banco, não localStorage). */
export async function getMyWaitlist(token: string): Promise<string[]> {
  const { productIds } = await apiFetch<{ productIds: string[] }>("/me/waitlist", { token });
  return productIds;
}

/** Painel admin - quem está esperando o quê (mais recentes primeiro). */
export async function getAdminWaitlist(token: string, productId?: string): Promise<WaitlistEntry[]> {
  const q = productId ? `&productId=${encodeURIComponent(productId)}` : "";
  const { items } = await apiFetch<{ items: WaitlistEntry[] }>(`/admin/waitlist?perPage=100${q}`, { token });
  return items;
}

export interface WaitlistSummaryItem {
  productId: string;
  productTitle: string | null;
  productSlug: string | null;
  category: string | null;
  availability: "in_stock" | "coming_soon" | null;
  imageUrl: string | null;
  total: number;
  /** {"M": 4, "Qualquer": 2} */
  bySize: Record<string, number>;
  lastAt: string | null;
}

/** Painel - termômetro de interesse: total por produto/tamanho/categoria. */
export async function getWaitlistSummary(token: string): Promise<{ items: WaitlistSummaryItem[]; byCategory: Record<string, number>; total: number }> {
  return apiFetch("/admin/waitlist/summary", { token });
}
