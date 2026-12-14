import { apiFetch } from "../apiClient";

/** Ponto de postagem (unidade da transportadora) - ver `posting_point` na API. */
export interface Agency {
  id: number | string;
  name: string;
  address: string;
  district: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  distanceKm: number | null;
}

export interface OrderPostingPoint {
  mode: "agencia" | "coleta" | "sem_envio";
  carrier: string | null;
  companyId?: number;
  agency: Agency | null;
  options: Agency[];
  pinned?: boolean;
}

export interface CarrierPostingPoints {
  companyId: number;
  carrier: string;
  required: boolean;
  agencies: Agency[];
  pinnedAgencyId: number | string | null;
}

export function getOrderPostingPoint(token: string, orderId: string) {
  return apiFetch<OrderPostingPoint>(`/admin/orders/${encodeURIComponent(orderId)}/posting-point`, { token });
}

export function listPostingPoints(token: string) {
  return apiFetch<{ carriers: CarrierPostingPoints[] }>("/admin/shipping/posting-points", { token });
}

export function pinPostingPoint(token: string, companyId: number, agencyId: number | string | null) {
  return apiFetch<{ pinned: Record<string, number | string> }>("/admin/shipping/posting-points", {
    method: "PATCH",
    token,
    body: { companyId, agencyId },
  });
}

export function mapsUrl(a: Agency) {
  const q = a.latitude != null && a.longitude != null ? `${a.latitude},${a.longitude}` : [a.name, a.address, a.district, a.city].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}
