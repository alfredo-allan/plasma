"use client";

import { useSyncExternalStore } from "react";
import { createPersistedStore } from "@/lib/createPersistedStore";

/**
 * Carrinho - vive no LocalStorage (`plasma:cart`), como no Scathon: não
 * precisa de login pra montar o carrinho, e ele sobrevive a fechar a aba.
 * O servidor só entra em cena no checkout (`POST /api/v1/checkout`), que
 * confere preço, estoque, cor e tamanho de novo - o que está aqui é
 * "intenção de compra", nunca a fonte da verdade do preço.
 */
export interface CartLine {
  /** Id do produto no backend (`p-001`...) - é o que vai pro checkout */
  productId: string;
  slug: string;
  name: string;
  imageUrl: string;
  category: string;
  color: string;
  size: string;
  quantity: number;
  /** Preço unitário em centavos, no momento em que entrou no carrinho */
  priceCents: number;
}

/** Linhas iguais = mesmo produto + cor + tamanho (aí só soma a quantidade) */
export function lineKey(line: Pick<CartLine, "productId" | "color" | "size">): string {
  return `${line.productId}::${line.color}::${line.size}`;
}

export const MAX_QUANTITY_PER_LINE = 10;

export const cartStore = createPersistedStore<CartLine[]>("plasma:cart", []);

export function useCart(): CartLine[] {
  return useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot, cartStore.getServerSnapshot);
}

/** Total de itens no carrinho (soma das quantidades), lido do LocalStorage. */
export function useCartCount(): number {
  return useCart().reduce((sum, line) => sum + line.quantity, 0);
}

export function cartSubtotalCents(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.priceCents * line.quantity, 0);
}

export function addToCart(line: Omit<CartLine, "quantity">, quantity = 1): void {
  cartStore.setValue((lines) => {
    const key = lineKey(line);
    const existing = lines.find((l) => lineKey(l) === key);
    if (existing) {
      return lines.map((l) =>
        lineKey(l) === key
          ? { ...l, quantity: Math.min(MAX_QUANTITY_PER_LINE, l.quantity + quantity), priceCents: line.priceCents }
          : l,
      );
    }
    return [...lines, { ...line, quantity: Math.min(MAX_QUANTITY_PER_LINE, quantity) }];
  });
}

export function setLineQuantity(key: string, quantity: number): void {
  cartStore.setValue((lines) =>
    quantity <= 0
      ? lines.filter((l) => lineKey(l) !== key)
      : lines.map((l) => (lineKey(l) === key ? { ...l, quantity: Math.min(MAX_QUANTITY_PER_LINE, quantity) } : l)),
  );
}

export function removeLine(key: string): void {
  cartStore.setValue((lines) => lines.filter((l) => lineKey(l) !== key));
}

export function clearCart(): void {
  cartStore.setValue([]);
}
