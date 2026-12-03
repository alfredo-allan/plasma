import { apiFetch } from "../apiClient";

/** Aviso do site - `GET /me/notifications` (cliente) e `/admin/notifications` (loja). */
export interface SiteNotification {
  id: number;
  /** pago, separado, embalado, enviado, rastreio, entregue, problema, cancelado, avaliacao, interesse... */
  kind: string;
  title: string;
  body: string;
  /** caminho interno pra onde o clique leva (/pedido/ID, /admin?aba=...) */
  link: string;
  orderId: string | null;
  createdAt: string;
  read: boolean;
}

export type NotificationAudience = "customer" | "admin";

interface ListResponse {
  notifications: SiteNotification[];
  unread: number;
}

const BASE: Record<NotificationAudience, string> = {
  customer: "/me/notifications",
  admin: "/admin/notifications",
};

export function getUnreadNotifications(token: string | null, audience: NotificationAudience): Promise<ListResponse> {
  return apiFetch<ListResponse>(`${BASE[audience]}?unread=1`, { token });
}

export function markNotificationsRead(
  token: string | null,
  audience: NotificationAudience,
  ids: number[] | "all",
): Promise<{ updated: number }> {
  return apiFetch<{ updated: number }>(`${BASE[audience]}/read`, {
    method: "POST",
    token,
    body: ids === "all" ? { all: true } : { ids },
  });
}
