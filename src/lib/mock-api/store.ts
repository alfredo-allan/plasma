import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { ApiUser, UserRole } from "@/types/user";

/**
 * "Banco" do backend mock - equivale à tabela `users` do Flask
 * (`app/models/user.py`). Fica em memória (em `globalThis`, pra sobreviver
 * ao hot reload do `next dev`), então contas criadas no cadastro somem
 * quando o servidor reinicia - as duas contas de teste abaixo sempre
 * voltam. É um "setup lúdico": o contrato (rotas, campos, códigos de erro,
 * cookie, CSRF) é o mesmo do Flask, o armazenamento não.
 */

export interface MockUserRow {
  id: number;
  email: string;
  displayName: string;
  role: UserRole;
  phone: string | null;
  city: string | null;
  state: string | null;
  avatarUrl: string | null;
  passwordHash: string;
  /** Igual ao `token_version` do Flask: subir invalida todo token antigo */
  tokenVersion: number;
}

interface MockDb {
  users: Map<number, MockUserRow>;
  nextId: number;
}

// --- senha (scrypt, só pro mock - o Flask usa bcrypt) ----------------------

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function checkPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 32);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

// --- seed ------------------------------------------------------------------

function seed(): MockDb {
  const db: MockDb = { users: new Map(), nextId: 1 };
  const add = (email: string, displayName: string, role: UserRole, city: string | null) => {
    const id = db.nextId++;
    db.users.set(id, {
      id,
      email,
      displayName,
      role,
      phone: null,
      city,
      state: city ? "SP" : null,
      avatarUrl: null,
      passwordHash: hashPassword("senha123"),
      tokenVersion: 0,
    });
  };
  add("admin@plasma.com", "Admin Plasma", "admin", "São Paulo");
  add("cliente@plasma.com", "Cliente Plasma", "customer", "São Paulo");
  return db;
}

const globalForDb = globalThis as unknown as { __plasmaMockDb?: MockDb };
export const mockDb: MockDb = (globalForDb.__plasmaMockDb ??= seed());

// --- consultas -------------------------------------------------------------

export function findUserByEmail(email: string): MockUserRow | undefined {
  const target = email.trim().toLowerCase();
  for (const user of mockDb.users.values()) if (user.email === target) return user;
  return undefined;
}

export function findUserById(id: number): MockUserRow | undefined {
  return mockDb.users.get(id);
}

export function createCustomer(input: { email: string; displayName: string; password: string }): MockUserRow {
  const id = mockDb.nextId++;
  const row: MockUserRow = {
    id,
    email: input.email.trim().toLowerCase(),
    displayName: input.displayName.trim(),
    // SEMPRE customer - igual ao Flask: não existe caminho público pra virar admin
    role: "customer",
    phone: null,
    city: null,
    state: null,
    avatarUrl: null,
    passwordHash: hashPassword(input.password),
    tokenVersion: 0,
  };
  mockDb.users.set(id, row);
  return row;
}

/** Igual a `User.to_public_dict()` - nunca inclui o hash da senha */
export function toPublicDict(user: MockUserRow): ApiUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    phone: user.phone,
    city: user.city,
    state: user.state,
    avatarUrl: user.avatarUrl,
  };
}
