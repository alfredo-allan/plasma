/**
 * O que o cliente vê na cotação de frete: sempre as 3 MELHORES (ou menos,
 * se o destino tiver menos), nunca a lista inteira do Melhor Envio:
 * - a mais BARATA;
 * - a mais RÁPIDA (se for a mesma, sobra mais uma vaga);
 * - completa com as de melhor CUSTO-BENEFÍCIO.
 * Usado na calculadora do produto/carrinho e no checkout. O painel
 * ("Testar frete") ainda mostra o `rest`.
 */
export type ShippingTag = "barato" | "rapido" | "equilibrado";

export interface RankedShipping<T> {
  item: T;
  tags: ShippingTag[];
}

/** quantas opções o cliente vê (a lista do Melhor Envio passa de 10) */
export const MAX_SHOWN = 3;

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

  // completa até 3 com as de melhor custo-benefício (preço e prazo somados,
  // cada um normalizado de 0 a 1); a 1ª que entrar ganha o selo
  const [pMin, pMax] = [price(cheapest), Math.max(...list.map(price))];
  const [dMin, dMax] = [days(fastest), Math.max(...list.map(days))];
  const norm = (v: number, min: number, max: number) => (max > min ? (v - min) / (max - min) : 0);
  const score = (i: T) => norm(price(i), pMin, pMax) + norm(days(i), dMin, dMax);
  const others = byPrice
    .filter((i) => i !== cheapest && i !== fastest)
    .sort((a, b) => score(a) - score(b) || price(a) - price(b));
  for (const [n, item] of others.slice(0, MAX_SHOWN - best.length).entries()) {
    best.push({ item, tags: n === 0 ? ["equilibrado"] : [] });
  }
  const shown = new Set(best.map((b) => b.item));
  return { best, rest: byPrice.filter((i) => !shown.has(i)) };
}

export const SHIPPING_TAG_LABEL: Record<ShippingTag, string> = {
  barato: "Mais barato",
  rapido: "Mais rápido",
  equilibrado: "Custo-benefício",
};
