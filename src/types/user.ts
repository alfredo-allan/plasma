/**
 * Espelha `User.to_public_dict()` do backend Flask (`app/models/user.py`),
 * exceto `id` (número lá, string aqui - mesma convenção do Scathon).
 */
export type UserRole = "admin" | "customer";

export interface User {
  id: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
  phone?: string | null;
  /** Soltos no perfil - nada a ver com endereços de entrega */
  city?: string | null;
  state?: string | null;
  role: UserRole;
}

/** Formato cru que a API devolve (antes do `mapUser`) */
export interface ApiUser {
  id: number;
  email: string;
  displayName: string;
  role: UserRole;
  phone: string | null;
  city: string | null;
  state: string | null;
  avatarUrl: string | null;
}
