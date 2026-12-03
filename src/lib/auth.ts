import type { ApiUser, User } from "@/types/user";
import { apiFetch, ApiError } from "./apiClient";

/**
 * Login/cadastro/perfil - mesmo contrato do backend Flask do Scathon
 * (`app/auth/__init__.py`, `app/account/__init__.py`). Hoje quem responde é
 * o backend mock (`src/app/api/v1/**`); quando o Flask da Plasma existir,
 * basta `FLASK_API_URL` no `.env` - nada aqui muda.
 *
 * Contas de teste do mock (só em desenvolvimento):
 *   cliente@plasma.com / senha123 (customer)
 *   admin@plasma.com   / senha123 (admin)
 */

interface AuthResponse {
  /**
   * O JWT de verdade - vem no corpo SÓ pra `POST /api/auth/login` (Next)
   * verificar servidor-a-servidor e abrir o cookie que libera `/admin`.
   * Uso transitório: NUNCA guarde em localStorage/<AuthContext/>. A sessão
   * de verdade já está no cookie httpOnly gravado nesta mesma resposta.
   */
  token: string;
  /** Valor de CSRF - é ISSO que o <AuthContext/> guarda */
  csrfToken: string;
  user: ApiUser;
}

export interface AuthResult {
  token: string;
  csrfToken: string;
  user: User;
}

export function mapUser(apiUser: ApiUser): User {
  return {
    id: String(apiUser.id),
    displayName: apiUser.displayName,
    email: apiUser.email,
    avatarUrl: apiUser.avatarUrl,
    phone: apiUser.phone,
    city: apiUser.city,
    state: apiUser.state,
    role: apiUser.role,
  };
}

/** `POST /api/v1/auth/login` */
export async function loginRequest(email: string, password: string): Promise<AuthResult> {
  const data = await apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: { email, password },
  });
  return { token: data.token, csrfToken: data.csrfToken, user: mapUser(data.user) };
}

export interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
}

/** `POST /api/v1/auth/register` - o servidor SEMPRE cria `role: "customer"`. */
export async function registerRequest(input: RegisterInput): Promise<AuthResult> {
  const data = await apiFetch<AuthResponse>("/auth/register", { method: "POST", body: input });
  return { token: data.token, csrfToken: data.csrfToken, user: mapUser(data.user) };
}

/** `GET /api/v1/auth/me` - confere se a sessão (cookie) ainda vale */
export async function meRequest(token: string): Promise<User> {
  const data = await apiFetch<{ user: ApiUser }>("/auth/me", { token });
  return mapUser(data.user);
}

/**
 * Recupera a sessão só pelo cookie httpOnly - quando o Safari (ITP) apagou
 * o localStorage mas o login continua valendo. A API devolve o usuário e o
 * CSRF da própria sessão. `null` = não há sessão (401) ou rede fora.
 */
export async function recoverSessionRequest(): Promise<AuthResult | null> {
  try {
    const data = await apiFetch<{ user: ApiUser; csrfToken?: string | null }>("/auth/me", { token: null });
    if (!data.csrfToken) return null;
    return { token: data.csrfToken, csrfToken: data.csrfToken, user: mapUser(data.user) };
  } catch {
    return null;
  }
}

export interface ProfileUpdateInput {
  displayName?: string;
  phone?: string | null;
  city?: string | null;
  state?: string | null;
}

/** `PATCH /api/v1/me` - nome, telefone, cidade, estado */
export async function updateProfile(token: string, input: ProfileUpdateInput): Promise<User> {
  const data = await apiFetch<{ user: ApiUser }>("/me", { method: "PATCH", token, body: input });
  return mapUser(data.user);
}

/** `POST /api/v1/auth/logout` - apaga o cookie httpOnly do backend */
export async function logoutRequest(): Promise<void> {
  await apiFetch<{ ok: boolean }>("/auth/logout", { method: "POST" });
}

export { ApiError };
