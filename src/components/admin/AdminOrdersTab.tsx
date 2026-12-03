"use client";

import clsx from "clsx";
import { useState } from "react";
import { ChevronDown, ExternalLink, FileUp, RefreshCw, Tag } from "lucide-react";
import {
  refreshOrderPayment,
  buyOrderShippingLabel,
  getAdminOrders,
  updateOrderStatus,
  uploadOrderInvoice,
  type AdminOrder,
  type OrderStatus,
} from "@/lib/backend/adminOrders";
import { getOrderById, type OrderDetail } from "@/lib/backend/orders";
import { OrderStatusBadge } from "@/components/store/OrderStatusBadge";
import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, formatDate } from "@/components/store/orderLabels";
import { AdminButton, Empty, LoadError, Loading, Panel, PanelTitle, inputClass, money } from "./ui";
import { useAdminData } from "./useAdminData";
import { useAdminTask, type TaskControls } from "./AdminTask";

const STATUSES: OrderStatus[] = ["processando", "a caminho", "entregue", "cancelado"];

/** Aba "Pedidos" - `GET /admin/orders`, mudar status/rastreio, etiqueta e nota */
export function AdminOrdersTab() {
  const [filter, setFilter] = useState<OrderStatus | "todos">("todos");
  const { data, error, reload, token } = useAdminData((t) => getAdminOrders(t));
  const [openId, setOpenId] = useState<string | null>(null);

  if (error) return <LoadError error={error} feature="A lista de pedidos" />;
  if (!data) return <Loading />;
  const orders = filter === "todos" ? data : data.filter((o) => o.status === filter);

  return (
    <Panel>
      <PanelTitle
        action={
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por status">
            {(["todos", ...STATUSES] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setFilter(s)}
                aria-pressed={filter === s}
                className={clsx(
                  "border-2 border-black px-2.5 py-1 text-xs font-bold uppercase",
                  filter === s ? "bg-black text-white" : "bg-white hover:bg-brand-gray",
                )}
              >
                {s === "todos" ? `Todos (${data.length})` : `${ORDER_STATUS[s].label} (${data.filter((o) => o.status === s).length})`}
              </button>
            ))}
          </div>
        }
      >
        Pedidos
      </PanelTitle>
      {orders.length === 0 ? (
        <Empty>Nenhum pedido nesse filtro.</Empty>
      ) : (
        <ul>
          {orders.map((order) => (
            <OrderRow
              key={order.id}
              order={order}
              token={token}
              open={openId === order.id}
              onToggle={() => setOpenId((id) => (id === order.id ? null : order.id))}
              onChanged={reload}
            />
          ))}
        </ul>
      )}
    </Panel>
  );
}

function OrderRow({
  order,
  token,
  open,
  onToggle,
  onChanged,
}: {
  order: AdminOrder;
  token: string | null;
  open: boolean;
  onToggle: () => void;
  onChanged: () => void;
}) {
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [tracking, setTracking] = useState(order.trackingCode ?? "");
  const [busy, setBusy] = useState(false);
  const task = useAdminTask();
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const total = order.items.reduce((s, i) => s + i.price * i.quantity, 0) + order.shippingCost;

  function toggle() {
    onToggle();
    if (!open && !detail && token) getOrderById(token, order.id).then(setDetail).catch(() => {});
  }

  /** Ações do pedido passam pela janela de progresso (passos, %, erro do backend) */
  async function run(title: string, stepLabel: string, success: string, action: (t: TaskControls) => Promise<unknown>) {
    setBusy(true);
    setMessage(null);
    const ok = await task.run(
      title,
      async (t) => {
        t.step(stepLabel);
        await action(t);
        return true;
      },
      { success },
    );
    setBusy(false);
    if (ok) onChanged();
  }

  const a = detail?.shipping.address;

  return (
    <li className="border-b-2 border-black last:border-b-0">
      <button type="button" onClick={toggle} aria-expanded={open} className="flex w-full flex-wrap items-center gap-3 px-5 py-4 text-left text-sm hover:bg-brand-gray">
        <span className="font-bold">{order.id}</span>
        <span className="text-zinc-500">{formatDate(order.placedAt)}</span>
        <span className="min-w-0 flex-1 truncate">
          {order.customerName} <span className="text-zinc-500">· {order.customerEmail}</span>
        </span>
        <span className="font-bold">{money(total)}</span>
        {order.payment && (
          <span className="text-xs text-zinc-600">{PAYMENT_STATUS[order.payment.status] ?? order.payment.status}</span>
        )}
        <OrderStatusBadge status={order.status} />
        <ChevronDown className={clsx("size-4 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="grid gap-6 border-t border-black/10 bg-brand-gray/60 px-5 py-5 text-sm lg:grid-cols-3">
          <div>
            <p className="mb-2 font-bold uppercase">Itens</p>
            <ul className="flex flex-col gap-1">
              {order.items.map((i) => (
                <li key={i.id}>
                  {i.quantity}× {i.title} · {money(i.price)}
                </li>
              ))}
            </ul>
            <p className="mt-3">
              Frete: {order.shippingMethod === "combinar_com_vendedor" ? "combinar com o cliente" : `${order.shippingCarrier ?? "Melhor Envio"} · ${money(order.shippingCost)}`}
            </p>
            {order.payment && (
              <p className="mt-1">
                {PAYMENT_METHOD[order.payment.method]} · bruto {money(order.payment.grossAmount)} · taxa {money(order.payment.feeAmount)} · líquido{" "}
                {money(order.payment.netAmount)}
              </p>
            )}
          </div>

          <div>
            <p className="mb-2 font-bold uppercase">Entrega</p>
            {a ? (
              <p className="text-zinc-700">
                {a.recipientName}
                <br />
                {a.street}, {a.number}
                {a.complement ? ` - ${a.complement}` : ""}
                <br />
                {a.neighborhood} · {a.city}/{a.state} · {a.cep}
              </p>
            ) : (
              <p className="text-zinc-500">Carregando endereço…</p>
            )}
            {order.recipientDocument && <p className="mt-1">Documento: {order.recipientDocument}</p>}
            {detail?.shipping.note && <p className="mt-2 italic">“{detail.shipping.note}”</p>}
          </div>

          <div className="flex flex-col gap-3">
            <p className="font-bold uppercase">Ações</p>
            <div className="flex gap-2">
              <select value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)} className={inputClass} aria-label="Status do pedido">
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {ORDER_STATUS[s].label}
                  </option>
                ))}
              </select>
            </div>
            <input
              value={tracking}
              onChange={(e) => setTracking(e.target.value)}
              placeholder="Código de rastreio"
              aria-label="Código de rastreio"
              className={inputClass}
            />
            <AdminButton
              disabled={busy || !token}
              onClick={() =>
                run(`Pedido ${order.id}`, "Salvando status e rastreio", "Pedido atualizado - o cliente recebe o aviso por e-mail.", () =>
                  updateOrderStatus(token!, order.id, status, tracking.trim() || null),
                )
              }
            >
              Salvar status
            </AdminButton>

            {order.payment && order.payment.status === "pending" && order.status !== "cancelado" && (
              <div className="flex flex-col gap-1 border-2 border-dashed border-black/40 p-2">
                <p className="text-xs text-zinc-600">
                  Pagamento ainda consta como pendente aqui. Se o cliente já pagou, o aviso do Mercado Pago pode ter atrasado:
                </p>
                <AdminButton
                  tone="light"
                  disabled={busy || !token}
                  onClick={() =>
                    run(`Pagamento do pedido ${order.id}`, "Conferindo direto no Mercado Pago", "Conferido no Mercado Pago - status do pedido atualizado.", async () => {
                      const r = await refreshOrderPayment(token!, order.id);
                      if (!r.changed && r.mpStatus !== "approved") {
                        throw new Error(`No Mercado Pago o pagamento ainda está "${r.mpStatus}" - nada mudou.`);
                      }
                    })
                  }
                >
                  <RefreshCw className="size-4" /> Conferir no Mercado Pago
                </AdminButton>
              </div>
            )}

            {order.shippingMethod === "melhor_envio" && order.payment?.status === "approved" &&
              (order.melhorEnvioLabelUrl ? (
                <a href={order.melhorEnvioLabelUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 underline">
                  <Tag className="size-4" /> Abrir etiqueta <ExternalLink className="size-3.5" />
                </a>
              ) : (
                <AdminButton
                  tone="red"
                  disabled={busy || !token}
                  onClick={() =>
                    run(`Etiqueta do pedido ${order.id}`, "Comprando etiqueta no Melhor Envio", "Etiqueta comprada - abrindo em outra aba.", async () => {
                      const { labelUrl } = await buyOrderShippingLabel(token!, order.id);
                      window.open(labelUrl, "_blank", "noopener");
                    })
                  }
                >
                  <Tag className="size-4" /> Comprar etiqueta
                </AdminButton>
              ))}

            <label className="inline-flex cursor-pointer items-center gap-1.5 self-start text-sm underline underline-offset-4">
              <FileUp className="size-4" /> {order.invoiceUrl ? "Trocar nota fiscal" : "Anexar nota fiscal"}
              <input
                type="file"
                accept="image/*,application/pdf"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file && token)
                    run(`Nota fiscal do pedido ${order.id}`, `Enviando ${file.name} (${(file.size / 1024 / 1024).toFixed(1)} MB)`, "Nota anexada ao pedido.", (t) =>
                      uploadOrderInvoice(token, order.id, file, t.progress),
                    );
                  e.target.value = "";
                }}
              />
            </label>
            {order.invoiceUrl && (
              <a href={order.invoiceUrl} target="_blank" rel="noreferrer" className="text-xs underline">
                Ver nota atual
              </a>
            )}
            {message && (
              <p className={clsx("text-xs", message.tone === "ok" ? "text-emerald-700" : "text-brand-plasma")}>{message.text}</p>
            )}
          </div>
        </div>
      )}
    </li>
  );
}
