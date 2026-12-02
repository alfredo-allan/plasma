/**
 * Cliente mínimo pra falar com o backend (Flask, ou o mock enquanto ele não
 * existe) - portado do Scathon (`src/lib/apiClient.ts`), com UMA diferença
 * importante, feita por causa do Safari:
 *
 * **A API é chamada pelo PRÓPRIO domínio da loja (`/api/v1/...`), nunca
 * direto no domínio do Flask.** No Scathon o navegador chamava a VPS (outro
 * site) com `credentials: "include"`, e o cookie de sessão vinha de lá com
 * `SameSite=None` - pro Safari isso é cookie de terceiro, bloqueado por
 * padrão (ITP, desde o Safari 13.1): o login "funcionava" e a chamada
 * seguinte voltava 401. Aqui o Next.js repassa `/api/v1/*` pro Flask por
 * trás (`rewrites` em `next.config.ts`), então pro navegador o cookie é
 * "da casa" (first-party) e o Safari aceita normalmente.
 *
 * O resto é o modelo do Scathon, igual:
 *  - o JWT de verdade vive num cookie `httpOnly` (nenhum JS lê);
 *  - `token` que circula no front é só o valor de CSRF, mandado como
 *    `X-CSRF-Token` em toda chamada que muda dado;
 *  - 401 numa chamada autenticada dispara `SESSION_EXPIRED_EVENT`, que o
 *    <AuthProvider/> escuta pra encerrar a sessão em um lugar só.
 */

/** Sempre relativo (mesma origem) no navegador - ver doc comment acima. */
export const API_BASE_URL = "/api/v1";

/** Disparado em `window` quando uma chamada autenticada volta 401. */
export const SESSION_EXPIRED_EVENT = "plasma:session-expired";

/**
 * Fotos enviadas pelo painel (produtos, avatares, notas, avaliações) chegam
 * do Flask como `/media/...`. Na Plasma esse caminho já é servido pelo
 * próprio domínio da loja (rewrite `/media/*` no `next.config.ts`), então
 * não precisa prefixar origem nenhuma - a função existe pra manter a mesma
 * assinatura dos clientes portados do Scathon (`lib/backend/*`).
 */
export function resolveMediaUrl(path: string | null | undefined): string | null {
  return path || null;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: Record<string, string[]>;

  constructor(message: string, status: number, code?: string, details?: Record<string, string[]>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ApiFetchOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  /** JSON serializável, ou um `FormData` pronto (o `fetch` define o boundary) */
  body?: unknown;
  /**
   * Valor de CSRF da sessão atual (NÃO é o JWT). Marca a chamada como
   * autenticada (401 -> sessão expirada) e, se ela muda dado, vai no
   * header `X-CSRF-Token`.
   */
  token?: string | null;
}

interface ApiErrorPayload {
  error?: string;
  code?: string;
  details?: Record<string, string[]>;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { method = "GET", body, token } = options;

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const isMutating = method !== "GET";

  const headers: Record<string, string> = {};
  if (body !== undefined && !isFormData) headers["Content-Type"] = "application/json";
  if (token && isMutating) headers["X-CSRF-Token"] = token;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      // mesma origem: o cookie httpOnly vai e volta sozinho
      credentials: "same-origin",
      cache: "no-store",
      body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Não foi possível falar com o servidor agora.", 0, "network_error");
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // corpo vazio (204) - segue com null
  }

  if (!response.ok) {
    const err = (payload ?? {}) as ApiErrorPayload;

    // Só pra chamada AUTENTICADA: 401 numa rota pública (ex.: senha errada
    // no login) é credencial incorreta, não sessão morta.
    if (response.status === 401 && token && typeof window !== "undefined") {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }

    // 5xx SEM corpo JSON = quem respondeu foi o proxy do Next, não o Flask
    // (backend fora do ar / reiniciando) - mensagem diferente de "erro no Flask"
    if (payload === null && response.status >= 500) {
      throw new ApiError("O backend não respondeu.", response.status, "backend_unreachable");
    }
    throw new ApiError(
      err.error ?? "Não foi possível completar a solicitação.",
      response.status,
      err.code,
      err.details,
    );
  }

  return payload as T;
}

/**
 * Upload (multipart) com PROGRESSO real - `fetch` não informa quanto do
 * corpo já subiu, então aqui é `XMLHttpRequest`. Mesmas regras do
 * `apiFetch`: cookie da sessão, `X-CSRF-Token`, erro vira `ApiError` com a
 * mensagem do backend, 401 avisa que a sessão expirou.
 *
 * `onProgress(fração 0..1)` é chamado enquanto o arquivo sobe; quando chega
 * a 1 o servidor ainda está processando a foto (redimensionar, gravar) -
 * quem mostra a barra deve tratar esse trecho como "processando".
 */
export function apiUpload<T>(
  path: string,
  form: FormData,
  options: { token?: string | null; onProgress?: (fraction: number) => void } = {},
): Promise<T> {
  const { token, onProgress } = options;
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}${path}`);
    xhr.withCredentials = true;
    if (token) xhr.setRequestHeader("X-CSRF-Token", token);
    xhr.responseType = "text";

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.min(1, e.loaded / e.total));
    };
    xhr.onerror = () => reject(new ApiError("Não foi possível falar com o servidor agora.", 0, "network_error"));
    xhr.ontimeout = () => reject(new ApiError("O servidor demorou demais pra responder.", 0, "timeout"));
    xhr.onload = () => {
      let payload: unknown = null;
      try {
        payload = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        /* resposta sem JSON (ex.: 413 do nginx) */
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(1);
        resolve(payload as T);
        return;
      }
      if (payload === null && xhr.status >= 500) {
        reject(new ApiError("O backend não respondeu.", xhr.status, "backend_unreachable"));
        return;
      }
      const err = (payload ?? {}) as ApiErrorPayload;
      if (xhr.status === 401 && token && typeof window !== "undefined") {
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      }
      const fallback = xhr.status === 413 ? "Arquivo grande demais pro servidor aceitar." : "Não foi possível completar a solicitação.";
      reject(new ApiError(err.error ?? fallback, xhr.status, err.code, err.details));
    };
    xhr.send(form);
  });
}
