import { Bounded } from "@/components/Bounded";
import { CategoryListingClient } from "@/components/shop/CategoryListingClient";
import {
  PRODUCTS_PAGE_DEFAULTS,
  getFilterGroupsFor,
  getProductsPageSettings,
  getStorefrontProducts,
  listCategories,
  type ProductsPageSettings,
} from "@/lib/shop/api";
import type { Category } from "@/lib/shop/types";

// Toda a loja numa página. Título, frase, destaques (vêm primeiro), ocultos
// e se mostra as peças "Em breve" saem do painel (Admin > Pág. Produtos).
// Mesmo cache do catálogo: 60s, ou na hora quando o painel salva.
export const revalidate = 60;

/**
 * Backend fora do ar (ex.: no build do deploy) não pode derrubar a página:
 * sai com os padrões/lista vazia e o ISR refaz em até 60s.
 */
async function loadPage() {
  let settings: ProductsPageSettings = PRODUCTS_PAGE_DEFAULTS;
  try {
    settings = await getProductsPageSettings();
  } catch {
    /* padrões */
  }
  const [products, categories] = await Promise.all([
    getStorefrontProducts(settings).catch(() => []),
    listCategories().catch(() => []),
  ]);
  return { settings, products, categories };
}

export default async function ProdutosPage() {
  const { settings, products, categories } = await loadPage();

  const pageAsCategory = { slug: "produtos", name: settings.title, pluralName: settings.title } as unknown as Category;
  const chips = categories.map((c) => ({ slug: c.slug, label: c.pluralName }));

  return (
    <Bounded as="main">
      <CategoryListingClient
        category={pageAsCategory}
        initialProducts={products}
        filterGroups={getFilterGroupsFor(products)}
        subtitle={settings.subtitle || undefined}
        categoryChips={chips}
      />
    </Bounded>
  );
}

export async function generateMetadata() {
  const settings = await getProductsPageSettings().catch(() => PRODUCTS_PAGE_DEFAULTS);
  return {
    title: `${settings.title} | Plasma`,
    description: settings.subtitle || "Camisetas, bermudas, calças e moletons Plasma.",
  };
}
