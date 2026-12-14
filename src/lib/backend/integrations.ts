import { apiFetch } from "../apiClient";

export interface IntegrationStatus {
  id: "mercado_pago" | "melhor_envio";
  name: string;
  connected: boolean;
  mode: "sandbox" | "produção";
  requiredEnvVars: string[];
  webhookPath: string;
  docsUrl: string;
}

interface IntegrationsResponse {
  integrations: IntegrationStatus[];
}

/**
 * Estado real das integrações (`GET /api/v1/admin/integrations` - ver
 * `app/admin/__init__.py`), fase 4 do roadmap. Substitui o array estático
 * `INTEGRATIONS` (sempre `connected: false`) - agora `connected` reflete de
 * verdade se o servidor tem as credenciais configuradas
 * (`mercado_pago.is_connected()`/`melhor_envio.is_connected()`), nunca um
 * valor hardcoded. Exige token de admin.
 */
export async function getIntegrations(token: string): Promise<IntegrationStatus[]> {
  const data = await apiFetch<IntegrationsResponse>("/admin/integrations", { token });
  return data.integrations;
}

/**
 * Inicia a conexão OAuth com a Melhor Envio (`POST /admin/integrations/
 * melhor-envio/connect` - ver `app/admin/__init__.py`) - pedido do Alfredo
 * (2026-10-10): diferente do Mercado Pago/SMTP (credencial fixa, só preenche
 * o `.env`), a Melhor Envio exige autorizar numa tela deles, então o botão
 * "Conectar" pega essa URL e redireciona a página inteira pra lá
 * (`window.location.href = authorizeUrl` - ver `<AdminIntegrationsTab/>`),
 * nunca um `fetch` de novo depois.
 */
export async function connectMelhorEnvio(token: string): Promise<{ authorizeUrl: string }> {
  return apiFetch<{ authorizeUrl: string }>("/admin/integrations/melhor-envio/connect", {
    method: "POST",
    token,
  });
}

/** Embalagem de envio (saco + cartão + adesivos) - uma só pra loja toda. */
export interface ShippingPackage {
  weightGrams: number;
  widthCm: number;
  /** altura do saco em pé ("comprimento" pro Melhor Envio) */
  lengthCm: number;
  /** sanfona / profundidade - define quantas peças dobradas cabem */
  heightCm: number;
}

export async function getShippingPackage(token: string): Promise<ShippingPackage> {
  const data = await apiFetch<{ package: ShippingPackage }>("/admin/settings/shipping-package", { token });
  return data.package;
}

export async function saveShippingPackage(token: string, pkg: ShippingPackage): Promise<ShippingPackage> {
  const data = await apiFetch<{ package: ShippingPackage }>("/admin/settings/shipping-package", {
    method: "PATCH",
    token,
    body: pkg,
  });
  return data.package;
}

export interface ShippingDiagnosis {
  cep: string;
  options: { id: string; carrier: string; service: string; price: number; estimatedDays: number }[];
  /** serviços que o Melhor Envio recusou, com o motivo (ex.: Correios não habilitado) */
  unavailable: { carrier: string | null; service: string | null; reason: string }[];
  package: { width: number; height: number; length: number; weight: number };
}

export async function diagnoseShipping(token: string, cep: string): Promise<ShippingDiagnosis> {
  return apiFetch<ShippingDiagnosis>(`/admin/shipping/diagnose?cep=${encodeURIComponent(cep)}`, { token });
}

export interface FreeShippingSettings {
  enabled: boolean;
  capReais: number;
}

export function getFreeShippingSettings(token: string) {
  return apiFetch<FreeShippingSettings>("/admin/settings/free-shipping", { token });
}

export function saveFreeShippingSettings(token: string, body: Partial<FreeShippingSettings>) {
  return apiFetch<FreeShippingSettings>("/admin/settings/free-shipping", { method: "PATCH", token, body });
}

export interface ShippingSender {
  name: string | null;
  document: string | null;
  phone: string | null;
  email: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  district: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  missing: string[];
}

export function getShippingOverview(token: string) {
  return apiFetch<{ sender: ShippingSender; carriers: string[] }>("/admin/settings/shipping-overview", { token });
}
