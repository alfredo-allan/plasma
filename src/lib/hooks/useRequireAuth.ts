"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./useAuth";

/**
 * Tela que exige login: depois de hidratar, sem sessão -> `/login?from=`.
 * Devolve o mesmo que `useAuth()`.
 */
export function useRequireAuth(from: string) {
  const auth = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (auth.isReady && !auth.isAuthenticated) router.replace(`/login?from=${encodeURIComponent(from)}`);
  }, [auth.isReady, auth.isAuthenticated, from, router]);
  return auth;
}
