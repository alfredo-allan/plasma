"use client";

import { useState } from "react";
import { Bell, Eye, EyeOff, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { getAdminCustomers, getCustomerOrders, type AdminCustomer } from "@/lib/backend/adminCustomers";
import type { AdminOrder } from "@/lib/backend/adminOrders";
import { OrderStatusBadge } from "@/components/store/OrderStatusBadge";
import { formatDate } from "@/components/store/orderLabels";
import { UserAvatar } from "@/components/auth/UserAvatar";
import { Empty, LoadError, Loading, Panel, PanelTitle, inputClass, money } from "./ui";
import { useAdminData } from "./useAdminData";

/** CPF 123.456.789-01 / CNPJ 12.345.678/0001-90 */
function formatDocument(doc: string) {
  const d = doc.replace(/\D/g, "");
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  return doc;
}

/** Mostra só o miolo (***.456.789-**) até clicar em "mostrar" */
function maskDocument(doc: string) {
  const f = formatDocument(doc);
  const d = doc.replace(/\D/g, "");
  if (d.length === 11) return `***.${f.slice(4, 11)}-**`;
  if (d.length === 14) return `**.${f.slice(3, 10)}/****-**`;
  return "•••";
}

/** Cidade do perfil ou, se vazia, do primeiro endereço salvo */
function cityOf(c: AdminCustomer) {
  if (c.city) return `${c.city}/${c.state ?? ""}`;
  const a = c.addresses?.[0];
  return a ? `${a.city}/${a.state}` : null;
}

/** Aba "Clientes" - `GET /admin/customers` + ficha e pedidos de cada um */
export function AdminCustomersTab() {
  const { data, error, token } = useAdminData(getAdminCustomers);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [orders, setOrders] = useState<Record<string, AdminOrder[]>>({});
  const [showDoc, setShowDoc] = useState<string | null>(null);

  if (error) return <LoadError error={error} feature="A lista de clientes" />;
  if (!data) return <Loading />;
  const q = query.trim().toLowerCase();
  const qDigits = q.replace(/\D/g, "");
  const list = q
    ? data.filter((c) => {
        const text = [c.name, c.email, c.city, c.state, ...(c.addresses ?? []).flatMap((a) => [a.city, a.neighborhood, a.state])]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        const digits = `${c.phone ?? ""} ${c.document ?? ""}`.replace(/\D/g, "");
        return text.includes(q) || (qDigits.length >= 3 && digits.includes(qDigits));
      })
    : data;

  function toggle(c: AdminCustomer) {
    setOpen((e) => (e === c.email ? null : c.email));
    if (!orders[c.email] && token) getCustomerOrders(token, c.email).then((o) => setOrders((m) => ({ ...m, [c.email]: o })));
  }

  const withOrders = data.filter((c) => c.ordersCount > 0).length;

  return (
    <Panel>
      <PanelTitle
        action={
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar nome, e-mail, cidade, telefone, CPF"
            className={`${inputClass} w-72`}
            aria-label="Buscar cliente"
          />
        }
      >
        Clientes ({data.length})
      </PanelTitle>
      <p className="border-b border-black/10 px-5 py-2 text-xs text-zinc-500">
        {withOrders} já compraram · {data.length - withOrders} só cadastrados · total gasto {money(data.reduce((s, c) => s + c.totalSpent, 0))}
      </p>
      {list.length === 0 ? (
        <Empty>Nenhum cliente encontrado.</Empty>
      ) : (
        <ul>
          {list.map((c) => {
            const city = cityOf(c);
            const isOpen = open === c.email;
            return (
              <li key={c.email} className="border-b border-black/10 last:border-b-0">
                <button
                  type="button"
                  onClick={() => toggle(c)}
                  aria-expanded={isOpen}
                  className="grid w-full grid-cols-[auto,1fr,auto] items-center gap-x-4 gap-y-1 px-5 py-3 text-left text-sm hover:bg-brand-gray md:grid-cols-[auto,1.6fr,1fr,1fr,auto,auto]"
                >
                  <UserAvatar user={{ displayName: c.name, avatarUrl: c.avatarUrl }} className="size-9 text-sm" />
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{c.name}</span>
                    <span className="block truncate text-xs text-zinc-500">{c.email}</span>
                  </span>
                  <span className="hidden truncate text-xs md:block">{c.phone || <span className="text-zinc-400">sem telefone</span>}</span>
                  <span className="hidden truncate text-xs md:block">{city || <span className="text-zinc-400">sem cidade</span>}</span>
                  <span className="hidden text-right text-xs md:block">
                    {c.ordersCount} pedido(s)
                    <span className="block text-zinc-500">{c.lastOrderAt ? `último ${formatDate(c.lastOrderAt)}` : `desde ${formatDate(c.joinedAt)}`}</span>
                  </span>
                  <span className="text-right font-bold">{money(c.totalSpent)}</span>
                </button>

                {isOpen && (
                  <div className="grid gap-5 bg-brand-gray/60 px-5 py-4 text-sm lg:grid-cols-3">
                    {/* contato */}
                    <div className="flex flex-col gap-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Contato</p>
                      <a href={`mailto:${c.email}`} className="flex items-center gap-2 underline">
                        <Mail className="size-4" /> {c.email}
                      </a>
                      {c.phone ? (
                        <span className="flex flex-wrap items-center gap-2">
                          <Phone className="size-4" /> {c.phone}
                          {c.phoneDigits && (
                            <a
                              href={`https://wa.me/${c.phoneDigits}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 border-2 border-black bg-white px-1.5 py-0.5 text-xs font-bold"
                            >
                              <MessageCircle className="size-3.5" /> WhatsApp
                            </a>
                          )}
                        </span>
                      ) : (
                        <span className="text-zinc-500">Telefone não informado</span>
                      )}
                      <span className="flex items-center gap-2">
                        <span className="text-zinc-500">CPF/CNPJ:</span>
                        {c.document ? (
                          <>
                            <span className="font-mono">{showDoc === c.email ? formatDocument(c.document) : maskDocument(c.document)}</span>
                            <button
                              type="button"
                              onClick={() => setShowDoc(showDoc === c.email ? null : c.email)}
                              aria-label={showDoc === c.email ? "Esconder documento" : "Mostrar documento"}
                              className="p-0.5"
                            >
                              {showDoc === c.email ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                            </button>
                          </>
                        ) : (
                          <span className="text-zinc-500">só aparece depois de um frete pela Melhor Envio</span>
                        )}
                      </span>
                      <span className="text-xs text-zinc-500">Cliente desde {formatDate(c.joinedAt)}</span>
                    </div>

                    {/* endereços */}
                    <div className="flex flex-col gap-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Endereços ({c.addresses?.length ?? 0})</p>
                      {(c.addresses ?? []).length === 0 ? (
                        <span className="text-zinc-500">Nenhum endereço salvo.</span>
                      ) : (
                        c.addresses!.map((a) => (
                          <div key={a.id} className="flex gap-2">
                            <MapPin className="mt-0.5 size-4 shrink-0" />
                            <span>
                              <strong>{a.label}</strong>
                              <br />
                              {a.street}, {a.number}
                              {a.complement ? ` (${a.complement})` : ""} - {a.neighborhood}
                              <br />
                              {a.city}/{a.state} · CEP {a.cep}
                            </span>
                          </div>
                        ))
                      )}
                    </div>

                    {/* resumo + pedidos */}
                    <div className="flex flex-col gap-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Compras</p>
                      <span>
                        {c.ordersCount} pedido(s) · {money(c.totalSpent)}
                        {c.ordersCount > 0 && <span className="text-zinc-500"> · ticket médio {money(c.totalSpent / c.ordersCount)}</span>}
                      </span>
                      {(c.interests ?? []).length > 0 && (
                        <span className="flex items-start gap-2">
                          <Bell className="mt-0.5 size-4 shrink-0" />
                          <span>Pediu aviso de: {c.interests!.join(", ")}</span>
                        </span>
                      )}
                      {!orders[c.email] ? (
                        <p className="text-zinc-500">Carregando pedidos…</p>
                      ) : orders[c.email].length === 0 ? (
                        <p className="text-zinc-500">Nenhum pedido.</p>
                      ) : (
                        <ul className="flex flex-col gap-1.5">
                          {orders[c.email].map((o) => (
                            <li key={o.id} className="flex flex-wrap items-center gap-2">
                              <span className="font-bold">{o.id}</span>
                              <span className="text-zinc-500">{formatDate(o.placedAt)}</span>
                              <span>{money(o.items.reduce((s, i) => s + i.price * i.quantity, 0) + o.shippingCost)}</span>
                              <OrderStatusBadge status={o.status} />
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
