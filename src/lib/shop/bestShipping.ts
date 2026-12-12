/**
 * O que o cliente vê na cotação de frete: só as MELHORES (até 3), nunca a
 * lista inteira do Melhor Envio (que passa de 10 serviços):
 * - a mais BARATA;
 * - a mais RÁPIDA;
 * - a de melhor CUSTO-BENEFÍCIO entre as outras (preço e prazo somados,
 *   cada um normalizado de 0 a 1) - só entra se for diferente das duas.
 * Usado na calculadora do produto/carrinho e no checkout. O painel
 * ("Testar frete") ainda mostra o `rest`.
 */
export type ShippingTag = "barato" | "rapido" | "equilibrado";

export interface RankedShipping<T> {
  item: T;
  tags: ShippingTag[];
}

export function rankShipping<T>(
  list: T[],
  price: (item: T) => number,
  days: (item: T) => number,
): { best: RankedShipping<T>[]; rest: T[] } {
  if (list.length === 0) return { best: [], rest: [] };
  const byPrice = [...list].sort((a, b) => price(a) - price(b) || days(a) - days(b));
  const byDays = [...list].sort((a, b) => days(a) - days(b) || price(a) - price(b));
  const cheapest = byPrice[0];
  const fastest = byDays[0];
  const best: RankedShipping<T>[] =
    cheapest === fastest
      ? [{ item: cheapest, tags: ["barato", "rapido"] }]
      : [
          { item: cheapest, tags: ["barato"] },
          { item: fastest, tags: ["rapido"] },
        ];

  const others = byPrice.filter((i) => i !== cheapest && i !== fastest);
  if (others.length > 0 && cheapest !== fastest) {
    const [pMin, pMax] = [price(cheapest), Math.max(...list.map(price))];
    const [dMin, dMax] = [days(fastest), Math.max(...list.map(days))];
    const norm = (v: number, min: number, max: number) => (max > min ? (v - min) / (max - min) : 0);
    const score = (i: T) => norm(price(i), pMin, pMax) + norm(days(i), dMin, dMax);
    const balanced = [...others].sort((a, b) => score(a) - score(b) || price(a) - price(b))[0];
    // só vale mostrar se for melhor que as duas pontas no somatório
    if (score(balanced) < Math.min(score(cheapest), score(fastest))) best.push({ item: balanced, tags: ["equilibrado"] });
  }
  const shown = new Set(best.map((b) => b.item));
  return { best, rest: byPrice.filter((i) => !shown.has(i)) };
}

export const SHIPPING_TAG_LABEL: Record<ShippingTag, string> = {
  barato: "Mais barato",
  rapido: "Mais rápido",
  equilibrado: "Custo-benefício",
};
