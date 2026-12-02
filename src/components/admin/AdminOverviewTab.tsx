"use client";

import { AlertTriangle, ClipboardList, DollarSign, Users } from "lucide-react";
import { apiFetch } from "@/lib/apiClient";
import { getAdminOrders, type AdminOrder, type OrderStatus } from "@/lib/backend/adminOrders";
import { OrderStatusBadge } from "@/components/store/OrderStatusBadge";
import { formatDate } from "@/components/store/orderLabels";
import { Empty, LoadError, Loading, Panel, PanelTitle, money } from "./ui";
import { useAdminData } from "./useAdminData";

interface Overview {
  totalOrders: number;
  ordersByStatus: Record<OrderStatus, number>;
  totalRevenue: number;
  totalCustomers: number;
  lowStockProducts: number;
}

async function load(token: string) {
  const [overview, orders] = await Promise.all([
    apiFetch<Overview>("/admin/overview", { token }),
    getAdminOrders(token),
  ]);
  return { overview, recent: orders.slice(0, 6) };
}

/** Aba "Resumo" - `GET /admin/overview` + últimos pedidos */
export function AdminOverviewTab({ onOpenOrders }: { onOpenOrders: () => void }) {
  const { data, error } = useAdminData(load);
  if (error) return <LoadError error={error} feature="O painel" />;
  if (!data) return <Loading />;
  const { overview, recent } = data;

  const stats = [
    { icon: ClipboardList, label: "Pedidos", value: String(overview.totalOrders) },
    { icon: DollarSign, label: "Faturamento aprovado", value: money(overview.totalRevenue) },
    { icon: Users, label: "Clientes", value: String(overview.totalCustomers) },
    { icon: AlertTriangle, label: "Estoque baixo", value: String(overview.lowStockProducts), alert: overview.lowStockProducts > 0 },
  ];

  return (
    <div className="flex flex-col gap-8">
      <section aria-label="Números da loja" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(({ icon: Icon, label, value, alert }) => (
          <Panel key={label} className={alert ? "bg-amber-100 p-5" : "p-5"}>
            <Icon className="size-5 text-brand-plasma" />
            <p className="mt-3 text-xs uppercase tracking-widest text-zinc-500">{label}</p>
            <p className="mt-1 font-sans ~text-xl/3xl">{value}</p>
          </Panel>
        ))}
      </section>

      <section aria-label="Pedidos por status" className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {(Object.entries(overview.ordersByStatus) as [OrderStatus, number][]).map(([status, count]) => (
          <div key={status} className="flex items-center justify-between border-2 border-black bg-brand-gray px-4 py-3">
            <OrderStatusBadge status={status} />
            <span className="font-sans text-xl">{count}</span>
          </div>
        ))}
      </section>

      <Panel>
        <PanelTitle
          action={
            <button type="button" onClick={onOpenOrders} className="text-sm underline underline-offset-4 hover:text-brand-plasma">
              Ver todos
            </button>
          }
        >
          Últimos pedidos
        </PanelTitle>
        {recent.length === 0 ? (
          <Empty>Nenhum pedido ainda.</Empty>
        ) : (
          <ul>
            {recent.map((o: AdminOrder) => (
              <li key={o.id} className="flex flex-wrap items-center gap-3 border-b border-black/10 px-5 py-3 text-sm last:border-b-0">
                <span className="font-bold">{o.id}</span>
                <span className="text-zinc-500">{formatDate(o.placedAt)}</span>
                <span className="flex-1 truncate">{o.customerName}</span>
                <span>{money(o.items.reduce((s, i) => s + i.price * i.quantity, 0) + o.shippingCost)}</span>
                <OrderStatusBadge status={o.status} />
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
