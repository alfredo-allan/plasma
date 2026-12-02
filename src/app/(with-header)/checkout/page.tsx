import type { Metadata } from "next";
import { Bounded } from "@/components/Bounded";
import { CheckoutView } from "@/components/store/CheckoutView";

export const metadata: Metadata = { title: "Finalizar compra | Plasma", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <Bounded as="main">
      <CheckoutView />
    </Bounded>
  );
}
