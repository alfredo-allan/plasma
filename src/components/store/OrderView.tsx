"use client";

import { AuthNoteCard } from "./AuthNoteCard";
import { OrderTimeline } from "./OrderTimeline";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Package } from "lucide-react";
import { useAuth } from "@/lib/hooks/useAuth";
import { getOrderById, type OrderDetail } from "@/lib/backend/orders";
import { getMyReviews, type OwnReview } from "@/lib/backend/reviews";
import { OrderItemReview } from "./OrderItemReview";
import { OrderReturnPanel } from "./OrderReturnPanel";
import { usePaymentStatus } from "@/lib/hooks/usePaymentStatus";
import { ApiError } from "@/lib/apiClient";
import { formatBRL } from "@/lib/shop/format";
import { FormAlert } from "@/components/auth/fields";
import { ProductImage } from "@/components/shop/ProductImage";
import type { CategorySlug } from "@/lib/shop/types";
import { BackendRequired, isBackendMissing } from "./BackendRequired";
import { OrderStatusBadge } from "./OrderStatusBadge";
import { PAYMENT_METHOD, PAYMENT_STATUS, formatDate } from "./orderLabels";

const cents = (value: number) => Math.round(value * 100);

/**
 * Página do pedido (`/pedido/<id>`) - destino de volta do Mercado Pago
 * (`?status=failure|pending`, e `?mock=true` no modo simulado) e onde o
 * cliente acompanha status, pagamento e rastreio. Só o dono (ou admin) vê:
 * o Flask confere em `GET /orders/<id>`.
 */
export function OrderView({ orderId }: { orderId: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const { token, isAuthenticated, isReady } = useAuth();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [error, setError] = useState<"missing" | "not_found" | "other" | null>(null);

  useEffect(() => {
    if (isReady && !isAuthenticated) router.replace(`/login?from=/pedido/${encodeURIComponent(orderId)}`);
  }, [isReady, isAuthenticated, orderId, router]);

  useEffect(() => {
    if (!token) return;
    getOrderById(token, orderId)
      .then(setOrder)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 404 && err.code) setError("not_found");
        else if (isBackendMissing(err)) setError("missing");
        else setError("other");
      });
  }, [token, orderId]);

  // pagamento ainda pendente: a página se atualiza sozinha quando cair
  // pedido entregue: cada peça pode ser avaliada (uma avaliação por produto)
  const [myReviews, setMyReviews] = useState<Record<string, OwnReview> | null>(null);
  const delivered = order?.status === "entregue";
  useEffect(() => {
    if (!delivered || !token) return;
    getMyReviews(token)
      .then((list) => setMyReviews(Object.fromEntries(list.map((r) => [r.productId, r]))))
      .catch(() => setMyReviews({}));
  }, [delivered, token]);
  useEffect(() => {
    if (myReviews && window.location.hash === "#avaliar") document.getElementById("avaliar")?.scrollIntoView({ behavior: "smooth" });
  }, [myReviews]);
  const pending = order?.payment?.status === "pending" && order.status !== "cancelado";
  const live = usePaymentStatus(token, orderId, pending);
  const [justPaid, setJustPaid] = useState(false);
  useEffect(() => {
    if (!token || !live.status || live.status.paymentStatus === "pending" || !pending) return;
    getOrderById(token, orderId)
      .then((o) => {
        setOrder(o);
        if (live.status?.paid) setJustPaid(true);
      })
      .catch(() => {});
  }, [live.status, token, orderId, pending]);

  if (error === "missing") return <BackendRequired feature="O acompanhamento de pedidos" />;
  if (error) {
    return (
      <FormAlert>
        {error === "not_found" ? "Pedido não encontrado na sua conta." : "Não deu pra carregar o pedido agora."}
      </FormAlert>
    );
  }
  if (!order) return <div className="h-96 animate-pulse bg-black/5" aria-busy="true" />;

  // cartão transparente volta com ?pagamento=approved|pending
  const returnStatus = params.get("status") ?? (params.get("pagamento") === "pending" ? "pending" : null);
  const isMock = params.get("mock") === "true";
  const a = order.shipping.address;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-zinc-500">Pedido {order.id}</p>
          <h1 className="font-sans uppercase leading-none ~text-2xl/4xl">
            {returnStatus === "failure" ? "Pagamento não concluído" : "Valeu pela compra!"}
          </h1>
          <p className="mt-2 text-sm text-zinc-600">Feito em {formatDate(order.placedAt)}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      {justPaid && (
        <p role="status" aria-live="assertive" className="border-2 border-black bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900">
          ✓ Pagamento confirmado agora! Seu pedido entrou na fila de separação.
        </p>
      )}
      {pending && !justPaid && (
        <p role="status" aria-live="polite" className="flex items-center gap-2 border-2 border-dashed border-black/40 px-4 py-3 text-sm">
          <span className="relative flex size-2.5" aria-hidden>
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand-plasma opacity-60" />
            <span className="relative inline-flex size-2.5 rounded-full bg-brand-plasma" />
          </span>
          Aguardando a confirmação do pagamento - esta página atualiza sozinha.
        </p>
      )}

      {order.timeline && order.timeline.length > 0 && <OrderTimeline steps={order.timeline} trackingCode={order.shipping.trackingCode} />}

      {returnStatus === "failure" && (
        <FormAlert>O pagamento não foi aprovado. Seu pedido está reservado - tente pagar de novo ou fale com a gente.</FormAlert>
      )}
      {returnStatus === "pending" && (
        <FormAlert tone="success">Pagamento em análise. Assim que o Mercado Pago confirmar, o status muda aqui.</FormAlert>
      )}
      {isMock && (
        <p className="border-2 border-dashed border-zinc-400 p-3 text-xs text-zinc-600">
          Modo de teste: o Mercado Pago ainda não está configurado no backend, então nenhum pagamento foi cobrado.
        </p>
      )}

      {order.authNotes && order.authNotes.length > 0 && (
        <section className="flex flex-col gap-3" aria-label="Nota de autenticidade">
          <p className="text-sm">
            Sua peça vai com {order.authNotes.length === 1 ? "esta cédula" : "estas cédulas"} - ela{order.authNotes.length === 1 ? " é" : "s são"} a prova de que é Plasma
            legítima. Guarde e confira em{" "}
            <Link href="/conta/autenticidade" className="font-bold underline">
              Autenticidade Plasma
            </Link>
            .
          </p>
          {order.authNotes.map((n) => (
            <AuthNoteCard key={n.serial + n.valueLabel} note={n} showOrder={false} />
          ))}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.6fr,1fr] lg:items-start">
        <ul id="avaliar" className="flex scroll-mt-32 flex-col border-2 border-black bg-white">
          {order.items.map((item, index) => (
            <li key={`${item.productId}-${item.color}-${item.size}`} className="flex flex-wrap gap-4 border-b-2 border-black p-4 last:border-b-0">
              <div className="relative size-20 shrink-0 bg-brand-gray">
                <ProductImage
                  src={item.imageUrl}
                  category={(item.category || "camisetas") as CategorySlug}
                  alt={item.title}
                  fill
                  sizes="80px"
                  className="object-contain p-1.5"
                />
              </div>
              <div className="flex flex-1 flex-col gap-1 text-sm">
                <Link href={`/produtos/${item.slug}`} className="font-sans uppercase hover:text-brand-plasma">
                  {item.title}
                </Link>
                <span className="text-xs text-zinc-500">
                  {item.color} · Tam. {item.size} · {item.quantity}×
                </span>
              </div>
              <span className="text-sm font-bold">{formatBRL(cents(item.price) * item.quantity)}</span>
              <div className="w-full empty:hidden">
                  {/* uma avaliação por produto: o formulário vai só na 1ª linha dele */}
                  {delivered && token && myReviews && order.items.findIndex((i) => i.productId === item.productId) === index && (
                    <OrderItemReview
                      slug={item.slug}
                      token={token}
                      existing={myReviews[item.productId] ?? null}
                      onSaved={(review) => setMyReviews((cur) => ({ ...(cur ?? {}), [item.productId]: review }))}
                    />
                  )}
              </div>
            </li>
          ))}
        </ul>

        <aside className="flex flex-col gap-5 border-2 border-black bg-brand-gray p-6 shadow-[6px_6px_0_#000] text-sm">
          <dl className="flex flex-col gap-2">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{formatBRL(cents(order.subtotal))}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Frete{order.shipping.carrier ? ` (${order.shipping.carrier})` : ""}</dt>
              <dd>{order.shipping.method === "combinar_com_vendedor" ? "a combinar" : formatBRL(cents(order.shipping.cost))}</dd>
            </div>
            <div className="flex justify-between border-t-2 border-black pt-2 font-sans text-base uppercase">
              <dt>Total</dt>
              <dd>{formatBRL(cents(order.subtotal + order.shipping.cost))}</dd>
            </div>
          </dl>

          {order.payment && (
            <p>
              <strong>{PAYMENT_METHOD[order.payment.method] ?? order.payment.method}</strong> ·{" "}
              {PAYMENT_STATUS[order.payment.status] ?? order.payment.status}
              {order.payment.installments && order.payment.installments > 1 && (
                <span className="block text-xs text-zinc-500">
                  {order.payment.installments}x no cartão
                  {order.payment.totalPaidAmount ? ` · total com juros do parcelamento: ${formatBRL(cents(order.payment.totalPaidAmount))}` : ""}
                </span>
              )}
            </p>
          )}

          <div>
            <p className="mb-1 font-bold">Entrega</p>
            <p className="text-zinc-700">
              {a.recipientName}
              <br />
              {a.street}, {a.number}
              {a.complement ? ` - ${a.complement}` : ""}
              <br />
              {a.neighborhood} · {a.city}/{a.state} · {a.cep}
            </p>
            {order.shipping.note && <p className="mt-2 italic text-zinc-600">“{order.shipping.note}”</p>}
          </div>

          {order.shipping.trackingCode ? (
            <a
              href={`https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(order.shipping.trackingCode)}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 border-2 border-black bg-white px-3 py-2 font-bold hover:bg-black hover:text-white"
            >
              <Package className="size-4" /> Rastrear: {order.shipping.trackingCode}
            </a>
          ) : (
            <p className="text-xs text-zinc-500">O código de rastreio aparece aqui assim que o pedido for despachado.</p>
          )}

          <Link href="/conta/pedidos" className="underline underline-offset-4 hover:text-brand-plasma">
            Ver todos os meus pedidos
          </Link>
        </aside>
      </div>

      {delivered && token && <OrderReturnPanel orderId={order.id} items={order.items} token={token} />}
    </div>
  );
}
