import type { Metadata } from "next";
import { Bounded } from "@/components/Bounded";
import { CartView } from "@/components/store/CartView";

export const metadata: Metadata = { title: "Carrinho | Plasma", robots: { index: false } };

export default function CarrinhoPage() {
  return (
    <Bounded as="main">
      <CartView />
    </Bounded>
  );
}
