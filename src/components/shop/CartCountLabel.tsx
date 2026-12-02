"use client";

import { useCartCount } from "@/lib/shop/cart";

/**
 * Contador do carrinho no <Header/> (componente de servidor) - lê o mesmo
 * store da navbar flutuante. Antes da hidratação mostra 0, igual ao HTML do
 * servidor.
 */
export function CartCountLabel({ variant }: { variant: "short" | "long" }) {
  const count = useCartCount();
  return <>{variant === "short" ? count : `Cart (${count})`}</>;
}
