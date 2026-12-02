"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/hooks/useAuth";

/**
 * Carrega dados de uma aba do painel com o token da sessão. Devolve
 * `{ data, error, reload }` - `reload()` depois de qualquer alteração.
 */
export function useAdminData<T>(loader: (token: string) => Promise<T>) {
  const { token } = useAuth();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);

  const reload = useCallback(() => {
    if (!token) return;
    setError(null);
    loader(token)
      .then(setData)
      .catch(setError);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `loader` é sempre uma função de módulo
  }, [token]);

  useEffect(reload, [reload]);
  return { data, error, reload, token };
}
