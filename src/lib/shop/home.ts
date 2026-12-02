/**
 * Dados da HOME vindos do painel (aba Home): cards de "Nossas Categorias" e
 * slides do carrossel. Lidos no servidor, com o mesmo cache do catálogo
 * (60s + limpeza na hora quando o painel salva - `refreshStorefront`).
 *
 * Sempre tem um plano B: sem backend, a home usa o conteúdo fixo de antes;
 * sem slides cadastrados, o carrossel mostra os produtos do catálogo -
 * a home nunca fica com buraco. Só é importado em componente de servidor.
 */
import { formatBRL } from "./format";
import { FlaskUnavailableError, flaskGet, type FlaskProduct } from "./flask";
import { MOCK_PRODUCTS } from "./mock-data";

export type SlideTheme = "Orange" | "Blue" | "Navy" | "Lime" | "Pink";

export interface HomeCategory {
  id: string;
  label: string;
  description: string | null;
  image: string;
  href: string;
  /** Selo do card (ex.: "Em breve") - ligado no painel. null = sem selo */
  badge: string | null;
}

export interface HomeSlide {
  id: string;
  title: string;
  description: string | null;
  image: string;
  href: string | null;
  buttonLabel: string;
  theme: SlideTheme;
  /** "Destaque" (cadastrado no painel) ou "Produto" (gerado do catálogo) */
  kicker: string;
  /** Selo de pré-lançamento (ex.: "Em breve"). null = sem selo */
  badge: string | null;
}

interface FlaskCategory {
  id: string;
  label: string;
  description?: string | null;
  imageUrl?: string | null;
  sortOrder?: number;
  showOnHome?: boolean;
  badgeLabel?: string | null;
}

interface FlaskSlide {
  id: number;
  title: string;
  description: string | null;
  imageUrl: string;
  linkUrl: string | null;
  buttonLabel: string | null;
  theme: SlideTheme;
  badgeLabel?: string | null;
}

/** O que a home mostrava antes do painel existir (e mostra sem backend) */
const FALLBACK_CATEGORIES: HomeCategory[] = [
  { id: "camisetas", label: "Camisetas", description: null, image: "/category/PlasmaPink&Cerebro.webp", href: "/categorias/camisetas", badge: null },
  { id: "bermudas", label: "Bermudas", description: null, image: "/category/bermuda.webp", href: "/categorias/bermudas", badge: null },
  { id: "calcas", label: "Calças", description: null, image: "/category/calca.webp", href: "/categorias/calcas", badge: null },
  { id: "moletons", label: "Blusas de Moletom", description: null, image: "/category/blusa.webp", href: "/categorias/moletons", badge: null },
];

const AUTO_THEMES: SlideTheme[] = ["Orange", "Blue", "Navy", "Pink"];

export async function getHomeCategories(): Promise<HomeCategory[]> {
  try {
    const data = await flaskGet<{ items: FlaskCategory[] }>("/categories");
    const items = (data?.items ?? [])
      .filter((c) => c.showOnHome !== false && c.imageUrl)
      .map((c) => ({
        id: c.id,
        label: c.label,
        description: c.description ?? null,
        image: c.imageUrl!,
        href: `/categorias/${c.id}`,
        badge: c.badgeLabel?.trim() || null,
      }));
    return items.length ? items : FALLBACK_CATEGORIES;
  } catch (err) {
    if (err instanceof FlaskUnavailableError) return FALLBACK_CATEGORIES;
    throw err;
  }
}

export async function getHomeSlides(): Promise<HomeSlide[]> {
  try {
    const data = await flaskGet<{ items: FlaskSlide[] }>("/home/slides");
    const slides = (data?.items ?? []).map<HomeSlide>((s) => ({
      id: `slide-${s.id}`,
      title: s.title,
      description: s.description,
      image: s.imageUrl,
      href: s.linkUrl,
      buttonLabel: s.buttonLabel || "Ver agora",
      theme: s.theme,
      kicker: "Destaque",
      badge: s.badgeLabel?.trim() || null,
    }));
    if (slides.length) return slides;

    // Nenhum slide no painel ainda: vitrine automática com os produtos reais
    const products = await flaskGet<{ items: FlaskProduct[] }>("/products?perPage=12");
    return productsToSlides(
      (products?.items ?? []).map((p) => ({
        id: p.id,
        title: p.title,
        slug: p.slug,
        image: p.coverImage ?? p.imageUrl,
        priceCents: Math.round(p.price * 100),
        comingSoon: p.availability === "coming_soon",
      })),
    );
  } catch (err) {
    if (!(err instanceof FlaskUnavailableError)) throw err;
    return productsToSlides(
      MOCK_PRODUCTS.map((p) => ({
        id: p.id,
        title: p.name,
        slug: p.slug,
        image: p.variants[0]?.images[0] ?? null,
        priceCents: p.priceCents,
        comingSoon: false,
      })),
    );
  }
}

function productsToSlides(
  products: { id: string; title: string; slug: string; image: string | null; priceCents: number; comingSoon: boolean }[],
): HomeSlide[] {
  return products
    .filter((p) => p.image)
    .slice(0, 5)
    .map((p, i) => ({
      id: `product-${p.id}`,
      title: p.title,
      description: p.comingSoon
        ? "Ainda não está à venda - demonstre interesse e seja avisado primeiro."
        : `${formatBRL(p.priceCents)} no Pix · ou em até 12x no cartão`,
      image: p.image!,
      href: `/produtos/${p.slug}`,
      buttonLabel: p.comingSoon ? "Tenho interesse" : "Ver peça",
      theme: AUTO_THEMES[i % AUTO_THEMES.length],
      kicker: p.comingSoon ? "Pré-lançamento" : "Na vitrine",
      badge: p.comingSoon ? "Em breve" : null,
    }));
}
