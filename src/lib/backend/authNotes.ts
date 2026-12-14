import { apiFetch, apiUpload } from "../apiClient";

/**
 * Notas de autenticidade Plasma - a cédula antiga brasileira (Cruzeiro,
 * Cruzado, Cruzado Novo...) que vai junto com cada peça. Padrão da série:
 * LETRA + 10 DÍGITOS + LETRA ("A 4169014085 A"). Rotas em
 * `plasma-api/app/admin/__init__.py` (painel) e `app/account/__init__.py`
 * (cliente).
 */

export type AuthNoteStatus = "disponivel" | "vinculada" | "anulada";
export type NoteCurrency = "cruzeiro" | "cruzado" | "cruzado_novo" | "cruzeiro_real" | "outra";

export const CURRENCY_LABEL: Record<NoteCurrency, string> = {
  cruzeiro: "Cruzeiros (Cr$)",
  cruzado: "Cruzados (Cz$)",
  cruzado_novo: "Cruzados Novos (NCz$)",
  cruzeiro_real: "Cruzeiros Reais (CR$)",
  outra: "Outra",
};

export function isNoteCurrency(value: string): value is NoteCurrency {
  return Object.prototype.hasOwnProperty.call(CURRENCY_LABEL, value);
}

/**
 * Modelos das cédulas do lote da loja (fotos do Alfredo) - só preenchem
 * valor/moeda/retrato; a série é sempre digitada da nota física.
 */
export const NOTE_PRESETS: {
  label: string;
  short: string;
  denomination: number;
  currency: NoteCurrency;
  portrait: string;
  stamp?: string;
}[] = [
  { label: "NCz$ 50", short: "Drummond", denomination: 50, currency: "cruzado_novo", portrait: "Carlos Drummond de Andrade", stamp: "50 Cruzeiros" },
  { label: "Cz$ 100", short: "JK", denomination: 100, currency: "cruzado", portrait: "Juscelino Kubitschek" },
  { label: "Cr$ 100", short: "Caxias", denomination: 100, currency: "cruzeiro", portrait: "Duque de Caxias" },
  { label: "Cz$ 50", short: "Oswaldo Cruz", denomination: 50, currency: "cruzado", portrait: "Oswaldo Cruz" },
  { label: "Cr$ 1.000", short: "Rio Branco", denomination: 1000, currency: "cruzeiro", portrait: "Barão do Rio Branco" },
  { label: "Cz$ 1.000", short: "Machado", denomination: 1000, currency: "cruzado", portrait: "Machado de Assis", stamp: "1 Cruzado Novo" },
  { label: "Cr$ 100", short: "Cecília", denomination: 100, currency: "cruzeiro", portrait: "Cecília Meireles" },
];

export interface AuthNoteType {
  id: number;
  denomination: number;
  currency: string;
  currencyLabel: string;
  currencySymbol: string;
  valueLabel: string;
  description: string;
}

export async function listAuthNoteTypes(token: string) {
  return (await apiFetch<{ items: AuthNoteType[] }>("/admin/auth-note-types", { token })).items;
}


export interface AuthNoteItem {
  id: number;
  title: string | null;
  slug: string | null;
  color: string | null;
  size: string | null;
  imageUrl: string | null;
}

export interface AdminAuthNote {
  id: number;
  serial: string;
  denomination: number;
  currency: NoteCurrency;
  valueLabel: string;
  portrait: string | null;
  stamp: string | null;
  note: string | null;
  photoUrl: string | null;
  status: AuthNoteStatus;
  orderId: string | null;
  item: AuthNoteItem | null;
  customerEmail: string | null;
  linkedAt: string | null;
  verifyCount: number;
  lastVerifiedAt: string | null;
  createdAt: string | null;
}

export interface AuthNoteInput {
  serial: string;
  denomination: number;
  currency: NoteCurrency;
  portrait?: string | null;
  stamp?: string | null;
  note?: string | null;
  /** Cédulas antigas fora do padrão LETRA + 10 DÍGITOS + LETRA */
  freeFormat?: boolean;
}

/** Só dígitos e letras, maiúsculo ("a4169014085a" -> "A4169014085A") */
export function normalizeSerial(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Máscara enquanto digita: "A 4169014085 A" */
export function maskSerial(raw: string): string {
  const s = normalizeSerial(raw).slice(0, 12);
  if (!/^[A-Z]/.test(s)) return s;
  const head = s[0];
  const digits = s.slice(1).replace(/[^0-9]/g, "").slice(0, 10);
  const rest = s.slice(1 + digits.length);
  const tail = digits.length === 10 ? rest.replace(/[^A-Z]/g, "").slice(0, 1) : "";
  return [head, digits, tail].filter(Boolean).join(" ");
}

export const SERIAL_OK = /^[A-Z]\d{10}[A-Z]$/;

// ---------- painel -----------------------------------------------------------

export async function listAuthNotes(token: string, status?: AuthNoteStatus, q?: string) {
  const query = new URLSearchParams();
  if (status) query.set("status", status);
  if (q) query.set("q", q);
  return apiFetch<{ items: AdminAuthNote[]; counts: Record<AuthNoteStatus, number> }>(`/admin/auth-notes?${query}`, { token });
}

export async function createAuthNote(token: string, input: AuthNoteInput) {
  return (await apiFetch<{ note: AdminAuthNote }>("/admin/auth-notes", { method: "POST", token, body: input })).note;
}

export async function updateAuthNote(token: string, id: number, patch: Partial<AuthNoteInput> & { status?: AuthNoteStatus }) {
  return (await apiFetch<{ note: AdminAuthNote }>(`/admin/auth-notes/${id}`, { method: "PATCH", token, body: patch })).note;
}

export async function deleteAuthNote(token: string, id: number) {
  await apiFetch(`/admin/auth-notes/${id}`, { method: "DELETE", token });
}

export async function uploadAuthNotePhoto(token: string, id: number, file: File, onProgress?: (f: number) => void) {
  const form = new FormData();
  form.append("file", file);
  return (await apiUpload<{ note: AdminAuthNote }>(`/admin/auth-notes/${id}/photo`, form, { token, onProgress })).note;
}

export async function linkAuthNote(token: string, id: number, orderItemId: number) {
  return (await apiFetch<{ note: AdminAuthNote }>(`/admin/auth-notes/${id}/link`, { method: "POST", token, body: { orderItemId } })).note;
}

export async function unlinkAuthNote(token: string, id: number, voidNote = false) {
  return (await apiFetch<{ note: AdminAuthNote }>(`/admin/auth-notes/${id}/unlink`, { method: "POST", token, body: { void: voidNote } })).note;
}

// ---------- cliente ----------------------------------------------------------

export interface CustomerAuthNote {
  serial: string;
  denomination: number;
  currency: NoteCurrency;
  valueLabel: string;
  portrait: string | null;
  stamp: string | null;
  photoUrl: string | null;
  orderId: string | null;
  item: AuthNoteItem | null;
  linkedAt: string | null;
}

export interface VerifyResult {
  authentic: boolean;
  ownedByYou?: boolean;
  serial: string;
  valueLabel?: string;
  portrait?: string | null;
  photoUrl?: string | null;
  product?: { title: string | null; slug: string | null; color: string | null; size: string | null };
  issuedMonth?: string | null;
  orderId?: string;
}

export async function getMyAuthNotes(token: string) {
  return (await apiFetch<{ items: CustomerAuthNote[] }>("/me/auth-notes", { token })).items;
}

export async function verifyAuthNote(token: string, serial: string, denomination?: string) {
  return apiFetch<VerifyResult>("/me/auth-notes/verify", {
    method: "POST",
    token,
    body: { serial, denomination: denomination || undefined },
  });
}
