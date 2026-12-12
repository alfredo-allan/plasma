/**
 * Escolhe o que mostrar primeiro na cotação de frete: a opção MAIS BARATA e
 * a MAIS RÁPIDA (às vezes são a mesma). O resto fica atrás de "ver todas",
 * ordenado por preço - o cliente decide rápido sem uma lista de 8 serviços.
 * Usado na calculadora do produto/carrinho e no checkout.
 */
export type ShippingTag = "barato" | "rapido";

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
  const rest = byPrice.filter((i) => i !== cheapest && i !== fastest);
  return { best, rest };
}

export const SHIPPING_TAG_LABEL: Record<ShippingTag, string> = {
  barato: "Mais barato",
  rapido: "Mais rápido",
};
