import { apiFetch, apiUpload, resolveMediaUrl } from "../apiClient";

export type PaymentMethod = "pix" | "credito" | "boleto";
export type PaymentStatus = "approved" | "pending" | "refunded" | "rejected";
export type OrderStatus = "processando" | "a caminho" | "entregue" | "cancelado";

export interface AdminOrderItem {
  /**
   * `OrderItem.id` de verdade (2026-10-11, pedido do Alfredo: convite de
   * avaliação sem login) - é exatamente o que `<AdminReviewsTab/>` manda em
   * `createReviewInvite` (ver `@/lib/adminReviews`) pra identificar qual
   * item do pedido vira o convite.
   */
  id: number;
  slug: string;
  title: string;
  imageUrl: string;
  price: number;
  quantity: number;
  /** variação comprada (pra separar a peça certa) */
  color?: string | null;
  size?: string | null;
}

/** Etapa da expedição (ver `Order.fulfillment_stage` no plasma-api) */
export type FulfillmentStage =
  | "aguardando_pagamento"
  | "separar"
  | "notas"
  | "embalar"
  | "enviar"
  | "enviado"
  | "entregue"
  | "cancelado";

export interface OrderFulfillment {
  stage: FulfillmentStage;
  units: number;
  notesLinked: number;
  paidAt: string | null;
  separatedAt: string | null;
  packedAt: string | null;
  shippedAt: string | null;
}

export interface PaymentReceipt {
  paymentId: string | null;
  method: PaymentMethod;
  status: PaymentStatus;
  grossAmount: number;
  feeAmount: number;
  netAmount: number;
}

export interface AdminOrder {
  id: string;
  placedAt: string;
  customerEmail: string;
  customerName: string;
  status: OrderStatus;
  shippingMethod: "melhor_envio" | "combinar_com_vendedor";
  shippingCarrier?: string | null;
  shippingCost: number;
  /**
   * Preenchido manualmente pelo admin (`<AdminOrdersTab/>`, junto da troca
   * de status) ou automaticamente pelo webhook da Melhor Envio (`POST /
   * webhooks/melhor-envio`, evento "shipped") quando a integração real
   * estiver ligada - `null` enquanto ninguém despachou ainda.
   */
  trackingCode?: string | null;
  /**
   * Foto da nota fiscal/comprovante anexada pelo admin (`POST /admin/orders/
   * {id}/invoice` - ver `<AdminOrdersTab/>`) e encaminhada ao cliente por
   * e-mail na hora do upload - `null` enquanto nada foi anexado ainda.
   */
  invoiceUrl?: string | null;
  /**
   * Id do serviço de frete (Correios/SEDEX/Jadlog/...) escolhido pelo
   * cliente no checkout - `null` em pedidos "combinar com o vendedor" ou
   * feitos antes dessa coluna existir. `<AdminOrdersTab/>` só mostra o botão
   * "Comprar etiqueta" quando isto existe (sem ele, `buy_label()` no
   * backend recusa a compra).
   */
  melhorEnvioServiceId?: string | null;
  /**
   * Link (PDF) da etiqueta já comprada e gerada de verdade na Melhor Envio
   * (`POST /admin/orders/{id}/shipping-label` - ver `buyOrderShippingLabel`
   * abaixo). `null` até o admin comprar.
   */
  melhorEnvioLabelUrl?: string | null;
  /**
   * CPF/CNPJ (só dígitos) do destinatário - desde 2026-10-10 (segunda
   * decisão do Alfredo no mesmo dia) é o PRÓPRIO CLIENTE que digita isso no
   * checkout (modal `<RecipientDocumentModal/>`) quando o frete é pela
   * Melhor Envio, não mais o admin na hora de comprar a etiqueta. `null`
   * em pedidos "combinar com o vendedor", ou feitos antes dessa mudança -
   * nesses casos `<AdminOrdersTab/>` ainda pede pro admin digitar na hora
   * (reserva, ver `buyOrderShippingLabel` abaixo).
   */
  recipientDocument?: string | null;
  items: AdminOrderItem[];
  payment: PaymentReceipt | null;
  fulfillment?: OrderFulfillment;
  shippingAddress?: {
    recipientName: string;
    cep: string;
    street: string;
    number: string;
    complement?: string | null;
    neighborhood: string;
    city: string;
    state: string;
  };
  authNotes?: import("./authNotes").AdminAuthNote[];
}

interface AdminOrdersResponse {
  items: AdminOrder[];
  page: number;
  perPage: number;
  total: number;
}

const MAX_PAGE_SIZE = 100;

/**
 * `item.imageUrl`/`invoiceUrl` são caminhos relativos quando apontam pro
 * backend (`/media/products/...`, `/media/invoices/...`) - sempre passam por
 * `resolveMediaUrl` antes de virar `src` de `<img>`/link, senão quebram (ver
 * doc comment dela em `@/lib/apiClient`). Compartilhado entre `getAdminOrders`
 * e `getCustomerOrders` (`@/lib/adminCustomers`) pra nunca divergir - os dois
 * devolvem o mesmo formato `AdminOrder`, só filtrado por pedido diferente.
 */
export function normalizeAdminOrder(order: AdminOrder): AdminOrder {
  return {
    ...order,
    invoiceUrl: resolveMediaUrl(order.invoiceUrl) ?? order.invoiceUrl,
    items: order.items.map((item) => ({ ...item, imageUrl: resolveMediaUrl(item.imageUrl) ?? item.imageUrl })),
  };
}

/**
 * Pedidos de toda a loja (`GET /api/v1/admin/orders` - ver `app/admin/
 * __init__.py`), fase 4 do roadmap. Substitui `getAdminOrders()`, que
 * devolvia um array mockado fixo - agora é a tabela `orders`/`payments`
 * real. Exige token de admin.
 */
export async function getAdminOrders(token: string, status?: OrderStatus): Promise<AdminOrder[]> {
  const query = new URLSearchParams({ perPage: String(MAX_PAGE_SIZE) });
  if (status) query.set("status", status);
  const data = await apiFetch<AdminOrdersResponse>(`/admin/orders?${query.toString()}`, { token });
  return data.items.map(normalizeAdminOrder);
}

/**
 * Anexa a foto da nota fiscal/comprovante a um pedido - o backend processa,
 * salva e já encaminha a foto pro cliente por e-mail na mesma chamada (ver
 * `POST /admin/orders/{id}/invoice` em `app/admin/__init__.py`); aqui só
 * devolve o pedido atualizado (`invoiceUrl` novo) pra `<AdminOrdersTab/>`
 * atualizar a lista sem precisar recarregar tudo de novo.
 */
export async function uploadOrderInvoice(
  token: string,
  orderId: string,
  file: File,
  onProgress?: (fraction: number) => void,
): Promise<AdminOrder> {
  const form = new FormData();
  form.append("file", file);
  const data = await apiUpload<{ order: AdminOrder }>(`/admin/orders/${encodeURIComponent(orderId)}/invoice`, form, {
    token,
    onProgress,
  });
  return normalizeAdminOrder(data.order);
}

/**
 * `trackingCode` é opcional de propósito (ver doc comment de
 * `OrderStatusUpdateSchema` no backend): omitido (chamada só com `status`),
 * o código de rastreio já salvo não é mexido - só entra no corpo quando
 * `<AdminOrdersTab/>` está especificamente salvando um código novo (string)
 * ou limpando um existente (`null`).
 */
export async function updateOrderStatus(
  token: string,
  orderId: string,
  status: OrderStatus,
  trackingCode?: string | null,
): Promise<void> {
  const body: { status: OrderStatus; trackingCode?: string | null } = { status };
  if (trackingCode !== undefined) body.trackingCode = trackingCode;
  await apiFetch(`/admin/orders/${encodeURIComponent(orderId)}/status`, {
    method: "PATCH",
    token,
    body,
  });
}

/**
 * Compra, paga, gera e imprime a etiqueta de verdade desse pedido na Melhor
 * Envio (`POST /admin/orders/{id}/shipping-label` - ver `app/admin/
 * __init__.py`'s `buy_order_shipping_label`).
 *
 * `recipientDocument` agora é OPCIONAL (mudou em 2026-10-10, segunda
 * decisão do dia): o normal é o cliente já ter digitado o CPF/CNPJ dele no
 * checkout (`AdminOrder.recipientDocument` acima) - `<AdminOrdersTab/>`
 * chama isto SEM esse argumento nesse caso, e o backend usa o valor já
 * salvo. Só é passado quando o pedido não tem documento salvo (reserva -
 * `<ShippingLabelModal/>` ainda pede pro admin digitar na hora). Lança se a
 * Melhor Envio recusar (saldo insuficiente, CPF inválido ou ausente, pedido
 * sem serviço associado etc.) - `<AdminOrdersTab/>` mostra a mensagem de
 * erro (`err.message`, já em português, vem pronta do backend) pro admin.
 */
export async function buyOrderShippingLabel(
  token: string,
  orderId: string,
  recipientDocument?: string,
): Promise<{ order: AdminOrder; labelUrl: string }> {
  const data = await apiFetch<{ order: AdminOrder; labelUrl: string }>(
    `/admin/orders/${encodeURIComponent(orderId)}/shipping-label`,
    { method: "POST", token, body: recipientDocument ? { recipientDocument } : {} },
  );
  return { order: normalizeAdminOrder(data.order), labelUrl: data.labelUrl };
}

/** Cancela a etiqueta no Melhor Envio (saldo volta em até 12 h) - só antes da postagem. */
export async function cancelOrderShippingLabel(token: string, orderId: string): Promise<AdminOrder> {
  const data = await apiFetch<{ order: AdminOrder }>(
    `/admin/orders/${encodeURIComponent(orderId)}/shipping-label/cancel`,
    { method: "POST", token },
  );
  return normalizeAdminOrder(data.order);
}

/** Busca no Melhor Envio o código de rastreio da etiqueta e grava no pedido. */
export async function refreshOrderTracking(token: string, orderId: string): Promise<{ order: AdminOrder; trackingCode: string }> {
  const data = await apiFetch<{ order: AdminOrder; trackingCode: string }>(
    `/admin/orders/${encodeURIComponent(orderId)}/tracking/refresh`,
    { method: "POST", token },
  );
  return { order: normalizeAdminOrder(data.order), trackingCode: data.trackingCode };
}

export interface AdminOverviewStats {
  totalOrders: number;
  approvedRevenueGross: number;
  approvedRevenueNet: number;
  pendingPayments: number;
  refundedOrRejected: number;
  averageTicket: number;
  ordersByStatus: Record<OrderStatus, number>;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Agregados pra `<AdminOverviewTab/>`, calculados aqui em cima da MESMA
 * lista que `<AdminOrdersTab/>` busca (`getAdminOrders`) - igual o mock
 * antigo fazia (ambas as abas nunca podem divergir porque derivam do mesmo
 * array), só que agora `orders` é real. `GET /api/v1/admin/overview`
 * existe no backend com um resumo mais simples (sem a quebra bruta/líquida
 * nem ticket médio) - esta função fica com a versão mais rica que o painel
 * já mostrava, já que dá pra computá-la inteira a partir de `AdminOrder[]`
 * sem precisar de um segundo formato de resposta.
 */
export function computeOverviewStats(orders: AdminOrder[]): AdminOverviewStats {
  const approved = orders.filter((order) => order.payment?.status === "approved");
  const pending = orders.filter((order) => order.payment?.status === "pending");
  const refundedOrRejected = orders.filter(
    (order) => order.payment?.status === "refunded" || order.payment?.status === "rejected",
  );
  const approvedRevenueGross = round2(approved.reduce((sum, order) => sum + (order.payment?.grossAmount ?? 0), 0));
  const approvedRevenueNet = round2(approved.reduce((sum, order) => sum + (order.payment?.netAmount ?? 0), 0));

  const ordersByStatus: Record<OrderStatus, number> = {
    processando: 0,
    "a caminho": 0,
    entregue: 0,
    cancelado: 0,
  };
  for (const order of orders) {
    ordersByStatus[order.status] += 1;
  }

  return {
    totalOrders: orders.length,
    approvedRevenueGross,
    approvedRevenueNet,
    pendingPayments: pending.length,
    refundedOrRejected: refundedOrRejected.length,
    averageTicket: approved.length ? round2(approvedRevenueGross / approved.length) : 0,
    ordersByStatus,
  };
}

// ---------------------------------------------------------------------------
// Expedição - fila de pedidos PAGOS (separar -> notas -> embalar -> enviar)
// ---------------------------------------------------------------------------

export interface ExpeditionQueue {
  items: AdminOrder[];
  counts: Partial<Record<FulfillmentStage, number>>;
  /** pagos que ainda não saíram - o número do selo na aba */
  pending: number;
}

export async function getExpedition(token: string): Promise<ExpeditionQueue> {
  const data = await apiFetch<ExpeditionQueue>("/admin/expedition", { token });
  return { ...data, items: data.items.map(normalizeAdminOrder) };
}

export async function setFulfillmentStep(
  token: string,
  orderId: string,
  step: "separado" | "embalado",
  done = true,
): Promise<AdminOrder> {
  const data = await apiFetch<{ order: AdminOrder }>(`/admin/orders/${encodeURIComponent(orderId)}/fulfillment`, {
    method: "POST",
    token,
    body: { step, done },
  });
  return normalizeAdminOrder(data.order);
}

/** Atalho: série da cédula que vai na caixa -> cadastra (se precisar) e vincula à peça */
export async function addItemAuthNote(
  token: string,
  orderId: string,
  itemId: number,
  note: { serial: string; denomination?: number; currency?: string; portrait?: string | null; stamp?: string | null; freeFormat?: boolean },
): Promise<{ order: AdminOrder; created: boolean }> {
  const data = await apiFetch<{ order: AdminOrder; created: boolean }>(
    `/admin/orders/${encodeURIComponent(orderId)}/items/${itemId}/auth-note`,
    { method: "POST", token, body: note },
  );
  return { order: normalizeAdminOrder(data.order), created: data.created };
}

/** "Conferir no Mercado Pago": busca o pagamento direto lá e atualiza o pedido (quando o aviso automático não chegou) */
export async function refreshOrderPayment(token: string, orderId: string): Promise<{ order: AdminOrder; mpStatus: string; changed: boolean }> {
  const data = await apiFetch<{ order: AdminOrder; mpStatus: string; changed: boolean }>(
    `/admin/orders/${encodeURIComponent(orderId)}/payment/refresh`,
    { method: "POST", token },
  );
  return { ...data, order: normalizeAdminOrder(data.order) };
}
