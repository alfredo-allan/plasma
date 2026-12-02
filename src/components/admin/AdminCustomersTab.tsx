"use client";

import { useState } from "react";
import { getAdminCustomers, getCustomerOrders, type AdminCustomer } from "@/lib/backend/adminCustomers";
import type { AdminOrder } from "@/lib/backend/adminOrders";
import { OrderStatusBadge } from "@/components/store/OrderStatusBadge";
import { formatDate } from "@/components/store/orderLabels";
import { UserAvatar } from "@/components/auth/UserAvatar";
import { Empty, LoadError, Loading, Panel, PanelTitle, inputClass, money } from "./ui";
import { useAdminData } from "./useAdminData";

/** Aba "Clientes" - `GET /admin/customers` + pedidos de cada um */
export function AdminCustomersTab() {
  const { data, error, token } = useAdminData(getAdminCustomers);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [orders, setOrders] = useState<Record<string, AdminOrder[]>>({});

  if (error) return <LoadError error={error} feature="A lista de clientes" />;
  if (!data) return <Loading />;
  const q = query.trim().toLowerCase();
  const list = q ? data.filter((c) => `${c.name} ${c.email} ${c.city ?? ""}`.toLowerCase().includes(q)) : data;

  function toggle(c: AdminCustomer) {
    setOpen((e) => (e === c.email ? null : c.email));
    if (!orders[c.email] && token) getCustomerOrders(token, c.email).then((o) => setOrders((m) => ({ ...m, [c.email]: o })));
  }

  return (
    <Panel>
      <PanelTitle action={<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar nome, e-mail, cidade" className={`${inputClass} w-64`} aria-label="Buscar cliente" />}>
        Clientes ({data.length})
      </PanelTitle>
      {list.length === 0 ? (
        <Empty>Nenhum cliente encontrado.</Empty>
      ) : (
        <ul>
          {list.map((c) => (
            <li key={c.email} className="border-b border-black/10 last:border-b-0">
              <button type="button" onClick={() => toggle(c)} aria-expanded={open === c.email} className="flex w-full flex-wrap items-center gap-4 px-5 py-3 text-left text-sm hover:bg-brand-gray">
                <UserAvatar user={{ displayName: c.name, avatarUrl: c.avatarUrl }} className="size-9 text-sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{c.name}</span>
                  <span className="block truncate text-xs text-zinc-500">
                    {c.email}
                    {c.phone ? ` · ${c.phone}` : ""}
                    {c.city ? ` · ${c.city}/${c.state}` : ""}
                  </span>
                </span>
                <span className="text-xs text-zinc-500">desde {formatDate(c.joinedAt)}</span>
                <span>{c.ordersCount} pedido(s)</span>
                <span className="font-bold">{money(c.totalSpent)}</span>
              </button>
              {open === c.email && (
                <div className="bg-brand-gray/60 px-5 py-3 text-sm">
                  {!orders[c.email] ? (
                    <p className="text-zinc-500">Carregando pedidos…</p>
                  ) : orders[c.email].length === 0 ? (
                    <p className="text-zinc-500">Nenhum pedido.</p>
                  ) : (
                    <ul className="flex flex-col gap-1.5">
                      {orders[c.email].map((o) => (
                        <li key={o.id} className="flex flex-wrap items-center gap-3">
                          <span className="font-bold">{o.id}</span>
                          <span className="text-zinc-500">{formatDate(o.placedAt)}</span>
                          <span>{money(o.items.reduce((s, i) => s + i.price * i.quantity, 0) + o.shippingCost)}</span>
                          <OrderStatusBadge status={o.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
