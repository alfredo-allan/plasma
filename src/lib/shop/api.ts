/**
 * Camada de acesso a dados da loja - a vitrine inteira passa por aqui.
 *
 * Duas fontes, escolhidas por `FLASK_API_URL`:
 *  - definida  -> backend Flask de verdade (`plasma-api`): `GET /categories`,
 *                 `GET /products?category=`, `GET /products/:slug`, frete em
 *                 `POST /shipping/quote` (Melhor Envio). Ver `./flask.ts`.
 *  - vazia     -> `mock-data.ts` (o "setup lúdico" original, com latência
 *                 artificial), pra desenvolver o front sem subir o backend.
 *
 * As assinaturas e os tipos (`types.ts`) são os mesmos nos dois modos - os
 * componentes não sabem de onde o produto veio.
 */
import {
  CATEGORIES,
  FILTER_GROUPS_BY_CATEGORY,
  MOCK_PRODUCTS,
} from "./mock-data";
import { discountPercent, slugify } from "./format";
import {
  FLASK_API_URL,
  flaskGet,
  mapCategory,
  mapProduct,
  type FlaskCategory,
  type FlaskProduct,
} from "./flask";
import { apiFetch } from "../apiClient";
import {
  ActiveFilters,
  Category,
  CategorySlug,
  FilterGroup,
  Product,
  ShippingOption,
  SortOption,
} from "./types";

function networkDelay(ms = 350) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isCategorySlug(value: string): value is CategorySlug {
  return CATEGORIES.some((c) => c.slug === value);
}

/** `true` quando a vitrine lê do Flask (ver doc comment do arquivo) */
export const USING_FLASK_CATALOG = Boolean(FLASK_API_URL);

interface FlaskList<T> {
  items: T[];
}

async function flaskCategories(): Promise<Category[]> {
  const data = await flaskGet<FlaskList<FlaskCategory>>("/categories");
  return (data?.items ?? []).map(mapCategory);
}

async function flaskProducts(categorySlug?: string): Promise<Product[]> {
  const query = new URLSearchParams({ perPage: "100" });
  if (categorySlug) query.set("category", categorySlug);
  const data = await flaskGet<FlaskList<FlaskProduct>>(`/products?${query}`);
  return (data?.items ?? []).map(mapProduct);
}

export async function listCategorySlugs(): Promise<CategorySlug[]> {
  if (USING_FLASK_CATALOG) {
    // Páginas geradas sob demanda (ISR) - o build não depende do backend estar no ar
    return [];
  }
  await networkDelay(50);
  return CATEGORIES.map((c) => c.slug);
}

export async function getCategory(slug: string): Promise<Category | null> {
  if (USING_FLASK_CATALOG) {
    const categories = await flaskCategories();
    return categories.find((c) => c.slug === slug) ?? null;
  }
  await networkDelay(150);
  if (!isCategorySlug(slug)) return null;
  return CATEGORIES.find((c) => c.slug === slug) ?? null;
}

export async function getFilterGroups(
  categorySlug: string
): Promise<FilterGroup[]> {
  if (USING_FLASK_CATALOG) {
    return buildFilterGroupsFrom(await flaskProducts(categorySlug));
  }
  await networkDelay(150);
  if (!isCategorySlug(categorySlug)) return [];
  return FILTER_GROUPS_BY_CATEGORY[categorySlug] ?? [];
}

export async function getProductsByCategory(
  categorySlug: string
): Promise<Product[]> {
  if (USING_FLASK_CATALOG) return flaskProducts(categorySlug);
  await networkDelay(400);
  if (!isCategorySlug(categorySlug)) return [];
  return MOCK_PRODUCTS.filter((p) => p.category === categorySlug);
}

// ---------------------------------------------------------------------------
// Página /produtos (toda a loja) - administrável no painel
// ---------------------------------------------------------------------------

export interface ProductsPageSettings {
  title: string;
  subtitle: string;
  /** ids que aparecem PRIMEIRO, nessa ordem */
  featuredIds: string[];
  /** ids que não aparecem na página */
  hiddenIds: string[];
  showComingSoon: boolean;
}

export const PRODUCTS_PAGE_DEFAULTS: ProductsPageSettings = {
  title: "Todos os produtos",
  subtitle: "Camisetas, bermudas, calças e moletons Plasma - tudo num lugar só.",
  featuredIds: [],
  hiddenIds: [],
  showComingSoon: true,
};

export async function getProductsPageSettings(): Promise<ProductsPageSettings> {
  if (!USING_FLASK_CATALOG) return PRODUCTS_PAGE_DEFAULTS;
  const data = await flaskGet<{ page: ProductsPageSettings }>("/pages/produtos");
  return { ...PRODUCTS_PAGE_DEFAULTS, ...(data?.page ?? {}) };
}

/** Todos os produtos da loja, já com a curadoria do painel aplicada */
export async function getStorefrontProducts(settings: ProductsPageSettings): Promise<Product[]> {
  const all = USING_FLASK_CATALOG ? await flaskProducts() : (await networkDelay(300), MOCK_PRODUCTS);
  const hidden = new Set(settings.hiddenIds);
  const visible = all.filter(
    (p) => !hidden.has(p.id) && (settings.showComingSoon || p.availability !== "coming_soon"),
  );
  const rank = new Map(settings.featuredIds.map((id, i) => [id, i]));
  // destaques primeiro (na ordem do painel); o resto mantém a ordem da API
  return [...visible].sort((a, b) => {
    const ra = rank.get(a.id) ?? Number.MAX_SAFE_INTEGER;
    const rb = rank.get(b.id) ?? Number.MAX_SAFE_INTEGER;
    return ra - rb;
  });
}

/** Todas as categorias (abas da página /produtos) */
export async function listCategories(): Promise<Category[]> {
  if (USING_FLASK_CATALOG) return flaskCategories();
  return CATEGORIES;
}

export function getFilterGroupsFor(products: Product[]): FilterGroup[] {
  return buildFilterGroupsFrom(products);
}

export async function listProductSlugs(): Promise<string[]> {
  if (USING_FLASK_CATALOG) return [];
  await networkDelay(50);
  return MOCK_PRODUCTS.map((p) => p.slug);
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  if (USING_FLASK_CATALOG) {
    const data = await flaskGet<{ product: FlaskProduct }>(`/products/${encodeURIComponent(slug)}`);
    return data ? mapProduct(data.product) : null;
  }
  await networkDelay(300);
  return MOCK_PRODUCTS.find((p) => p.slug === slug) ?? null;
}

export async function getRelatedProducts(
  product: Product,
  limit = 4
): Promise<Product[]> {
  const pool = USING_FLASK_CATALOG
    ? await flaskProducts(product.category)
    : (await networkDelay(250), MOCK_PRODUCTS);
  return pool
    .filter((p) => p.category === product.category && p.id !== product.id)
    .slice(0, limit);
}

/**
 * Filtros da página de categoria montados a partir dos produtos REAIS
 * (modo Flask): só aparecem tamanhos/cores que existem no catálogo, com a
 * contagem de produtos em cada opção.
 */
function buildFilterGroupsFrom(products: Product[]): FilterGroup[] {
  const sizeCount = new Map<string, number>();
  const colorCount = new Map<string, { label: string; count: number }>();
  for (const product of products) {
    const sizes = new Set(product.variants.flatMap((v) => v.sizes.map((s) => s.label)));
    sizes.forEach((label) => sizeCount.set(label, (sizeCount.get(label) ?? 0) + 1));
    for (const variant of product.variants) {
      const id = slugify(variant.colorName);
      const entry = colorCount.get(id) ?? { label: variant.colorName, count: 0 };
      entry.count += 1;
      colorCount.set(id, entry);
    }
  }
  const priceRanges = [
    { id: "ate-150", label: "Até R$ 150" },
    { id: "150-250", label: "R$ 150 a R$ 250" },
    { id: "250-350", label: "R$ 250 a R$ 350" },
    { id: "acima-350", label: "Acima de R$ 350" },
  ]
    .map((range) => ({
      ...range,
      count: products.filter((p) => isInPriceRange(p.priceCents, range.id)).length,
    }))
    .filter((range) => range.count > 0);

  const groups: FilterGroup[] = [
    {
      id: "tamanho",
      label: "Tamanho",
      options: [...sizeCount].map(([label, count]) => ({ id: label, label, count })),
    },
    { id: "preco", label: "Preço", options: priceRanges },
    {
      id: "cor",
      label: "Cores",
      options: [...colorCount].map(([id, { label, count }]) => ({ id, label, count })),
    },
  ];
  return groups.filter((group) => group.options.length > 0);
}

interface FlaskQuoteOption {
  id: string;
  carrier: string;
  service: string;
  price: number;
  estimatedDays: number;
}

/**
 * Cotação de frete. Roda no NAVEGADOR (calculadora da página de produto,
 * carrinho): chama `POST /api/v1/shipping/quote` pelo domínio da loja -
 * o Flask cota no Melhor Envio (ou no modo simulado dele, sem token). Sem
 * backend (só o mock do front), cai na simulação local abaixo.
 */
export async function calculateShipping(
  cep: string,
  /** peças do carrinho/produto - o frete usa o peso e a embalagem cadastrados */
  items: { productId: string; quantity: number; size?: string | null }[] = [],
): Promise<ShippingOption[]> {
  try {
    const data = await apiFetch<{ options: FlaskQuoteOption[] }>("/shipping/quote", {
      method: "POST",
      body: items.length ? { cep, items } : { cep },
    });
    return data.options.map((option) => ({
      id: option.id,
      label: `${option.carrier} · ${option.service}`,
      price: Math.round(option.price * 100),
      etaDays: option.estimatedDays,
    }));
  } catch (err) {
    // 404 = rota não existe (sem Flask, só o mock do front) -> simulação
    if (!(err instanceof Error) || (err as { status?: number }).status !== 404) throw err;
  }
  return simulateShipping(cep);
}

/** CEP fake -> opções de frete. Determinístico (mesmo CEP sempre dá o mesmo resultado), só pra parecer real. */
async function simulateShipping(cep: string): Promise<ShippingOption[]> {
  await networkDelay(600);
  const seed = cep.split("").reduce((sum, digit) => sum + Number(digit), 0);
  const freeShipping = seed % 3 === 0;

  return [
    {
      id: "pac",
      label: "PAC",
      price: freeShipping ? 0 : 1490 + (seed % 5) * 100,
      etaDays: 7 + (seed % 4),
    },
    {
      id: "sedex",
      label: "SEDEX",
      price: 2990 + (seed % 7) * 100,
      etaDays: 2 + (seed % 3),
    },
  ];
}

/**
 * Filtra e ordena uma lista de produtos já carregada.
 *
 * É síncrona e roda no cliente de propósito: assim que a listagem inicial
 * chega do servidor, marcar/desmarcar filtros ou trocar a ordenação não
 * precisa de uma nova ida à "API" - só faz sentido mover isso pro backend
 * quando os filtros virarem de fato querystring de uma rota real
 * (ex: GET /api/produtos?categoria=...&cor=...&tamanho=...).
 */
export function applyFiltersAndSort(
  products: Product[],
  filters: ActiveFilters,
  sort: SortOption
): Product[] {
  let result = products;

  for (const [groupId, selected] of Object.entries(filters)) {
    if (selected.length === 0) continue;
    result = result.filter((product) =>
      matchesFilterGroup(product, groupId, selected)
    );
  }

  return [...result].sort((a, b) => {
    switch (sort) {
      case "price-asc":
        return a.priceCents - b.priceCents;
      case "price-desc":
        return b.priceCents - a.priceCents;
      case "discount-desc":
        return (
          discountPercent(b.priceCents, b.compareAtPriceCents) -
          discountPercent(a.priceCents, a.compareAtPriceCents)
        );
      case "rating-desc":
        return b.reviews.average - a.reviews.average;
      case "newest":
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      case "relevance":
      default:
        return 0;
    }
  });
}

function matchesFilterGroup(
  product: Product,
  groupId: string,
  selected: string[]
): boolean {
  switch (groupId) {
    case "genero":
      return selected.includes(product.gender);
    // Não usado nas páginas de categoria atuais (cada uma já é uma
    // categoria só), mas fica pronto pra uma eventual listagem
    // multi-categoria (ex: "/ofertas" ou busca).
    case "categoria":
      return selected.includes(product.category);
    case "colecao":
      return !!product.collection && selected.includes(slugify(product.collection));
    case "cor":
      return product.variants.some((v) => selected.includes(slugify(v.colorName)));
    case "tamanho":
      return product.variants.some((v) =>
        v.sizes.some((s) => s.available && selected.includes(s.label))
      );
    case "preco":
      return selected.some((rangeId) => isInPriceRange(product.priceCents, rangeId));
    default:
      return true;
  }
}

function isInPriceRange(priceCents: number, rangeId: string): boolean {
  const price = priceCents / 100;
  switch (rangeId) {
    case "ate-150":
      return price <= 150;
    case "150-250":
      return price > 150 && price <= 250;
    case "250-350":
      return price > 250 && price <= 350;
    case "acima-350":
      return price > 350;
    default:
      return true;
  }
}
