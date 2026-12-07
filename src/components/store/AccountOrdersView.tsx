"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, Package, Star } from "lucide-react";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { getRecentOrders, type Order } from "@/lib/backend/orders";
import { getMyReviews } from "@/lib/backend/reviews";
import { formatBRL } from "@/lib/shop/format";
import { FormAlert } from "@/components/auth/fields";
import { ShopButton } from "@/components/shop/ShopButton";
import { AccountPageHeader } from "./AccountPageHeader";
import { BackendRequired, isBackendMissing } from "./BackendRequired";
import { OrderStatusBadge } from "./OrderStatusBadge";
import { formatDate } from "./orderLabels";

/** `/conta/pedidos` - `GET /api/v1/me/orders` */
export function AccountOrdersView() {
  const { token } = useRequireAuth("/conta/pedidos");
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<"missing" | "other" | null>(null);
  // produtos que o cliente já avaliou - pedido entregue com peça sem
  // avaliação ganha o selo "Avaliar"
  const [reviewed, setReviewed] = useState<Set<string> | null>(null);

  useEffect(() => {
    if (!token) return;
    getRecentOrders(token)
      .then(setOrders)
      .catch((err) => setError(isBackendMissing(err) ? "missing" : "other"));
    getMyReviews(token)
      .then((list) => setReviewed(new Set(list.map((r) => r.productId))))
      .catch(() => setReviewed(null));
  }, [token]);

  return (
    <div>
      <AccountPageHeader title="Meus pedidos" />
      {error === "missing" ? (
        <BackendRequired feature="O histórico de pedidos" />
      ) : error ? (
        <FormAlert>Não deu pra carregar seus pedidos agora.</FormAlert>
      ) : orders === null ? (
        <div className="h-64 animate-pulse bg-black/5" aria-busy="true" />
      ) : orders.length === 0 ? (
        <div className="flex flex-col items-center gap-4 border-2 border-black bg-brand-gray px-6 py-14 text-center">
          <Package className="size-10" strokeWidth={1.5} />
          <p>Você ainda não fez nenhum pedido.</p>
          <Link href="/categorias/camisetas">
            <ShopButton>Ver a loja</ShopButton>
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col border-2 border-black bg-white">
          {orders.map((order) => {
            const total =
              order.total != null
                ? Math.round(order.total * 100)
                : order.items.reduce((sum, i) => sum + Math.round(i.price * 100) * i.quantity, 0);
            const count = order.items.reduce((sum, i) => sum + i.quantity, 0);
            const toReview = order.status === "entregue" && reviewed !== null && order.items.some((i) => !reviewed.has(i.productId));
            return (
              <li key={order.id} className="border-b-2 border-black last:border-b-0">
                <Link
                  href={`/pedido/${encodeURIComponent(order.id)}${toReview ? "#avaliar" : ""}`}
                  className="group flex items-center gap-4 p-4 hover:bg-brand-gray sm:p-5"
                >
                  <div className="flex flex-1 flex-col gap-1">
                    <span className="font-sans uppercase">{order.id}</span>
                    <span className="text-xs text-zinc-500">
                      {formatDate(order.placedAt)} · {count} {count === 1 ? "item" : "itens"} · {formatBRL(total)}
                    </span>
                  </div>
                  {toReview && (
                    <span className="inline-flex items-center gap-1 border-2 border-black bg-brand-pink px-2 py-0.5 font-mono text-[11px] font-bold uppercase">
                      <Star className="size-3" aria-hidden /> Avaliar
                    </span>
                  )}
                  <OrderStatusBadge status={order.status} />
                  <ChevronRight className="size-5 text-zinc-400 group-hover:text-black" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
