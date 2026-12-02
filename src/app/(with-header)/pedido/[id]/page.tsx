import type { Metadata } from "next";
import { Suspense } from "react";
import { Bounded } from "@/components/Bounded";
import { OrderView } from "@/components/store/OrderView";

export const metadata: Metadata = { title: "Seu pedido | Plasma", robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

export default async function PedidoPage({ params }: Props) {
  const { id } = await params;
  return (
    <Bounded as="main">
      <Suspense fallback={<div className="h-96 animate-pulse bg-black/5" />}>
        <OrderView orderId={decodeURIComponent(id)} />
      </Suspense>
    </Bounded>
  );
}
