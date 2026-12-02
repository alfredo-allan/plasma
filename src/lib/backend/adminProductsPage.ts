import { apiFetch } from "../apiClient";
import type { ProductsPageSettings } from "../shop/api";

/**
 * Painel > aba "Pág. Produtos" - configura a página /produtos (toda a loja).
 * Rotas em `plasma-api/app/admin/__init__.py` (`/admin/pages/produtos`).
 */
export async function getProductsPageAdmin(token: string): Promise<ProductsPageSettings> {
  const data = await apiFetch<{ page: ProductsPageSettings }>("/admin/pages/produtos", { token });
  return data.page;
}

export async function saveProductsPage(token: string, page: Partial<ProductsPageSettings>): Promise<ProductsPageSettings> {
  const data = await apiFetch<{ page: ProductsPageSettings }>("/admin/pages/produtos", { method: "PATCH", token, body: page });
  return data.page;
}
