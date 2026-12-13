/**
 * Leitura do catálogo direto no backend Flask (`plasma-api`), feita no
 * SERVIDOR (páginas de categoria/produto são componentes de servidor).
 *
 * Por que não passa pelo `/api/v1` da loja: aqui não há navegador nem cookie
 * envolvidos - é servidor (Next) falando com servidor (Flask), então vai
 * direto em `FLASK_API_URL`, com cache de 60s (`revalidate`).
 *
 * Também traduz o formato do Flask (`to_summary_dict`/`to_detail_dict` em
 * `app/models/product.py`) pro `Product` da Plasma (`./types.ts`) - os
 * componentes da vitrine não sabem de onde o produto veio.
 */
import { CATEGORIES } from "./mock-data";
import { slugify } from "./format";
import type { Category, CategorySlug, Product, ProductVariant } from "./types";

/** `https://.../api/v1` sem a barra final, ou `null` (modo mock) */
export const FLASK_API_URL = process.env.FLASK_API_URL?.replace(/\/+$/, "") || null;

/** Quanto tempo (s) a vitrine guarda o catálogo antes de buscar de novo */
/**
 * Etiqueta do cache do catálogo. O painel chama `POST /api/revalidate`
 * depois de salvar produto/estoque e a vitrine atualiza NA HORA - os 60s
 * ficam só como rede de segurança (ex.: mudança feita direto no banco).
 */
export const CATALOG_CACHE_TAG = "catalog";

export const CATALOG_REVALIDATE_SECONDS = 60;

interface FlaskColor {
  listSeparately?: boolean;
  name: string;
  hex: string;
  imageUrl: string;
}

export interface FlaskProduct {
  id: string;
  slug: string;
  title: string;
  price: number;
  currency: string;
  category: string;
  rating: number;
  reviewCount: number;
  isNew: boolean;
  isBestSeller: boolean;
  availability: "in_stock" | "coming_soon";
  imageUrl: string | null;
  coverImage: string | null;
  hoverImageUrl: string | null;
  colors: FlaskColor[];
  /** Estoque por tamanho ({"P": 3, "M": 0}); null = sem controle por tamanho */
  sizeStock?: Record<string, number> | null;
  /** Cor -> tamanho -> peças; null = estoque não dividido por cor */
  stockMatrix?: Record<string, Record<string, number>> | null;
  /** Só no detalhe (`GET /products/{slug}`) */
  sizeChart?: { label: string; unit?: string; values: Record<string, number> }[] | null;
  sizes: string[];
  stock: number;
  createdAt: string | null;
  // só no detalhe
  styleCode?: string | null;
  specs?: { label: string; value: string }[] | null;
  description?: string | null;
  specimenImages?: string[];
  /** Só no detalhe, e só enquanto não está à venda */
  interestCount?: number | null;
}

export interface FlaskCategory {
  id: string;
  label: string;
}

export class FlaskUnavailableError extends Error {}

export async function flaskGet<T>(path: string): Promise<T | null> {
  if (!FLASK_API_URL) throw new FlaskUnavailableError("FLASK_API_URL não configurada");
  let response: Response;
  try {
    response = await fetch(`${FLASK_API_URL}${path}`, {
      next: { revalidate: CATALOG_REVALIDATE_SECONDS, tags: [CATALOG_CACHE_TAG] },
    });
  } catch (err) {
    throw new FlaskUnavailableError(`Backend fora do ar (${String(err)})`);
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new FlaskUnavailableError(`Backend respondeu ${response.status} em ${path}`);
  return (await response.json()) as T;
}

/** Categoria do Flask -> `Category` da Plasma (nome singular vem do catálogo local) */
export function mapCategory(category: FlaskCategory): Category {
  const known = CATEGORIES.find((c) => c.slug === category.id);
  return {
    slug: category.id as CategorySlug,
    name: known?.name ?? category.label,
    pluralName: category.label,
  };
}

/**
 * Produto do Flask -> `Product` da Plasma.
 *
 * O Flask guarda UMA foto por cor (`colors[].imageUrl`) e uma galeria do
 * produto (`specimenImages`). Aqui cada cor vira uma variante cuja galeria
 * começa pela foto dela, seguida das fotos da galeria que não são a foto de
 * OUTRA cor (ex.: a foto das costas da preta não aparece na branca, mas uma
 * foto "neutra" aparece nas duas).
 */
export function mapProduct(p: FlaskProduct): Product {
  const priceCents = Math.round(p.price * 100);
  const category = CATEGORIES.find((c) => c.slug === p.category);
  const buyable = p.availability === "in_stock" && p.stock > 0;
  // Tamanho indisponível (riscado) = zerado NAQUELA cor (grade cor x
  // tamanho) ou, sem grade, zerado no total do tamanho.
  const sizeLabels = p.sizes?.length ? p.sizes : ["Único"];
  const sizesFor = (colorName: string) =>
    sizeLabels.map((label) => ({
      label,
      available:
        buyable &&
        (p.stockMatrix
          ? (p.stockMatrix[colorName]?.[label] ?? 0) > 0
          : p.sizeStock
            ? (p.sizeStock[label] ?? 0) > 0
            : true),
    }));
  const gallery = p.specimenImages ?? [];
  const colorImages = new Set(p.colors.map((c) => c.imageUrl));

  const colors: FlaskColor[] = p.colors.length
    ? p.colors
    : [{ name: "Padrão", hex: "#111111", imageUrl: p.coverImage ?? p.imageUrl ?? "" }];

  const variants: ProductVariant[] = colors.map((color) => {
    const own = gallery.filter((url) => url !== color.imageUrl && !colorImages.has(url));
    const images = [color.imageUrl, ...own].filter(Boolean);
    return {
      id: `${p.slug}-${slugify(color.name)}`,
      colorName: color.name,
      colorHex: color.hex,
      images: images.length ? images : [p.coverImage ?? p.imageUrl ?? ""],
      sizes: sizesFor(color.name),
      listSeparately: !!color.listSeparately,
    };
  });

  // especificações cadastradas no painel; o código do modelo vai por último
  const specs = [...(p.specs ?? []), ...(p.styleCode ? [{ label: "Código", value: p.styleCode }] : [])];

  return {
    id: p.id,
    slug: p.slug,
    name: p.title,
    subtitle: p.availability === "coming_soon" ? "Pré-lançamento · Plasma" : `${category?.name ?? "Plasma"} · Plasma`,
    category: p.category as CategorySlug,
    gender: "unissex",
    description: p.description ?? "",
    specs,
    priceCents,
    // juros do parcelamento é do cliente (Mercado Pago, conta sem "parcelamento sem juros")
    installments: { times: 12, noInterest: false },
    reviews: { average: p.rating, count: p.reviewCount },
    variants,
    createdAt: p.createdAt ?? new Date(0).toISOString(),
    availability: p.availability === "coming_soon" ? "coming_soon" : buyable ? "in_stock" : "sold_out",
    interestCount: p.interestCount ?? null,
    sizeChart: p.sizeChart?.length ? p.sizeChart.map((r) => ({ label: r.label, unit: r.unit || "cm", values: r.values })) : undefined,
  };
}
