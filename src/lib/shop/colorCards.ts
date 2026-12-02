import { slugify } from "./format";
import type { Product } from "./types";

/** Valor do `?cor=` da PDP pra uma cor ("Off-white" -> "off-white") */
export const colorParam = (colorName: string) => slugify(colorName);

/**
 * Vitrine com poucos modelos: cada cor marcada no painel ("Listar esta cor
 * na grade principal") vira um card próprio - "Camiseta Plasma Incline -
 * Preto" e "... - Off-white" lado a lado - abrindo a PDP já naquela cor.
 *
 * Regras:
 * - Nenhuma cor marcada: um card só, como sempre.
 * - Alguma marcada: a cor principal (1ª) continua com o card dela e cada
 *   cor marcada ganha o seu - todos com o nome da cor no título.
 * - Filtro de cor ativo: dos cards expandidos, só aparecem os da cor
 *   filtrada (quem filtrou "Preto" não vê o card off-white).
 *
 * Cada card é uma cópia do produto com a cor dele PRIMEIRO em `variants`
 * (é a foto que o <ProductCard/> usa) e `gridColor` preenchido.
 */
export function expandColorCards(products: Product[], colorFilter: string[] = []): Product[] {
  const out: Product[] = [];
  for (const product of products) {
    const [primary] = product.variants;
    const marked = product.variants.filter((v) => v.listSeparately);
    if (!primary || marked.length === 0) {
      out.push(product);
      continue;
    }
    const cardVariants = [primary, ...marked.filter((v) => v.id !== primary.id)];
    for (const variant of cardVariants) {
      const slug = colorParam(variant.colorName);
      if (colorFilter.length && !colorFilter.includes(slug)) continue;
      out.push({
        ...product,
        name: `${product.name} - ${variant.colorName}`,
        variants: [variant, ...product.variants.filter((v) => v.id !== variant.id)],
        gridColor: { slug, name: variant.colorName },
      });
    }
  }
  return out;
}
