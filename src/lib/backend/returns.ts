import { apiFetch } from "../apiClient";

/** Troca e devolução - ver `plasma-api/app/returns`. */
export type ReturnKind = "arrependimento" | "troca" | "defeito";
export type ReturnStatus = "solicitada" | "aprovada" | "postada" | "recebida" | "concluida" | "recusada" | "cancelada";
export type ShippingPayer = "loja" | "cliente";

export interface ReturnItem {
  orderItemId: number;
  quantity: number;
  title: string | null;
  size: string | null;
  color: string | null;
  newSize?: string | null;
  newColor?: string | null;
}

export interface ReturnRequest {
  id: number;
  orderId: string;
  kind: ReturnKind;
  kindLabel: string;
  status: ReturnStatus;
  statusLabel: string;
  items: ReturnItem[];
  reason: string;
  shippingPayer: ShippingPayer;
  returnLabelUrl: string | null;
  returnTrackingCode: string | null;
  adminNote: string | null;
  refundAmount: number | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  // só no admin
  customerName?: string | null;
  customerEmail?: string | null;
  orderTotal?: number | null;
}

export interface ReturnKindRule {
  days: number;
  shippingPayer: ShippingPayer;
  refundsShipping: boolean;
  until: string;
  available: boolean;
}

export interface ReturnStatusResponse {
  eligibility: { delivered: boolean; kinds: Record<ReturnKind, ReturnKindRule> };
  requests: ReturnRequest[];
}

export const OPEN_RETURN_STATUSES: ReturnStatus[] = ["solicitada", "aprovada", "postada", "recebida"];

export function getOrderReturn(token: string | null, orderId: string) {
  return apiFetch<ReturnStatusResponse>(`/me/orders/${encodeURIComponent(orderId)}/return`, { token });
}

export function openOrderReturn(
  token: string | null,
  orderId: string,
  body: { kind: ReturnKind; reason: string; items: { orderItemId: number; quantity: number; newSize?: string; newColor?: string }[] },
) {
  return apiFetch<{ request: ReturnRequest }>(`/me/orders/${encodeURIComponent(orderId)}/return`, { method: "POST", token, body });
}

export function cancelMyReturn(token: string | null, id: number) {
  return apiFetch<{ request: ReturnRequest }>(`/me/returns/${id}/cancel`, { method: "POST", token });
}

export function sendReturnTracking(token: string | null, id: number, trackingCode: string) {
  return apiFetch<{ request: ReturnRequest }>(`/me/returns/${id}/tracking`, { method: "POST", token, body: { trackingCode } });
}

// --- admin ---
export function listAdminReturns(token: string) {
  return apiFetch<{ requests: ReturnRequest[]; open: number; policy: { exchangeDays: number; exchangeShippingPayer: ShippingPayer } }>(
    "/admin/returns",
    { token },
  );
}

export function updateAdminReturn(
  token: string,
  id: number,
  body: Partial<{ status: ReturnStatus; returnLabelUrl: string; returnTrackingCode: string; adminNote: string; refundAmount: number | null }>,
) {
  return apiFetch<{ request: ReturnRequest }>(`/admin/returns/${id}`, { method: "PATCH", token, body });
}
