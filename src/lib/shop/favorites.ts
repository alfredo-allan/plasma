"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPersistedStore } from "@/lib/createPersistedStore";
import { apiFetch, ApiError } from "@/lib/apiClient";
import { useAuth } from "@/lib/hooks/useAuth";
import type { FlaskProduct } from "./flask";

/**
 * Favoritos (lista de desejos).
 *
 *  - Visitante: ids no LocalStorage (`plasma:favorites`), como antes.
 *  - Logado: a fonte da verdade é a conta (`/api/v1/me/wishlist` no Flask),
 *    então o coração aparece marcado em qualquer aparelho. Ao entrar, o que
 *    o visitante já tinha favoritado é enviado pra conta (nada se perde).
 *  - Ao sair, a lista local é limpa (computador compartilhado).
 *
 * Um store só pro app inteiro: o coração do card e o da página de produto
 * ficam sempre em sincronia.
 */
const favoritesStore = createPersistedStore<string[]>("plasma:favorites", []);

/** Rota não existe = rodando só com o backend mock do front (sem Flask) */
function isMissingRoute(err: unknown) {
  return err instanceof ApiError && err.status === 404;
}

export function useFavorites() {
  const ids = useSyncExternalStore(
    favoritesStore.subscribe,
    favoritesStore.getSnapshot,
    favoritesStore.getServerSnapshot,
  );
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const { token, isAuthenticated } = useAuth();

  function isFavorite(id: string) {
    return ids.includes(id);
  }

  function toggleFavorite(id: string) {
    const willAdd = !ids.includes(id);
    favoritesStore.setValue((prev) => (willAdd ? [...prev, id] : prev.filter((i) => i !== id)));
    if (!isAuthenticated || !token) return;

    apiFetch(`/me/wishlist/${encodeURIComponent(id)}`, { method: willAdd ? "POST" : "DELETE", token }).catch(
      (err) => {
        if (isMissingRoute(err)) return; // sem Flask: fica só local
        // falhou de verdade: desfaz o clique otimista
        favoritesStore.setValue((prev) => (willAdd ? prev.filter((i) => i !== id) : [...prev, id]));
      },
    );
  }

  return { favoriteIds: ids, isFavorite, toggleFavorite, hydrated };
}

/**
 * Sincroniza favoritos com a conta quando a sessão muda. Montado uma vez,
 * no <Providers/>.
 */
export function FavoritesSync() {
  const { token, isAuthenticated, isReady } = useAuth();
  const syncedFor = useRef<string | null>(null);
  const wasAuthenticated = useRef(false);

  useEffect(() => {
    if (!isReady) return;

    if (!isAuthenticated || !token) {
      if (wasAuthenticated.current) favoritesStore.setValue([]); // saiu
      wasAuthenticated.current = false;
      syncedFor.current = null;
      return;
    }
    wasAuthenticated.current = true;
    if (syncedFor.current === token) return;
    syncedFor.current = token;

    (async () => {
      try {
        const data = await apiFetch<{ items: FlaskProduct[] }>("/me/wishlist", { token });
        const serverIds = data.items.map((p) => p.id);
        const localOnly = favoritesStore.getSnapshot().filter((id) => !serverIds.includes(id));
        // o que o visitante tinha favoritado antes de entrar vai pra conta
        await Promise.allSettled(
          localOnly.map((id) => apiFetch(`/me/wishlist/${encodeURIComponent(id)}`, { method: "POST", token })),
        );
        favoritesStore.setValue([...serverIds, ...localOnly]);
      } catch (err) {
        if (!isMissingRoute(err)) syncedFor.current = null; // tenta de novo depois
      }
    })();
  }, [isReady, isAuthenticated, token]);

  return null;
}
