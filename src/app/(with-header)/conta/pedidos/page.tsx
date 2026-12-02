import type { Metadata } from "next";
import { Bounded } from "@/components/Bounded";
import { AccountOrdersView } from "@/components/store/AccountOrdersView";

export const metadata: Metadata = { title: "Meus pedidos | Plasma", robots: { index: false } };

export default function Page() {
  return (
    <Bounded as="main">
      <AccountOrdersView />
    </Bounded>
  );
}
