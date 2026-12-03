"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getUnreadNotifications,
  markNotificationsRead,
  type NotificationAudience,
  type SiteNotification,
} from "@/lib/backend/notifications";

const EVERY_MS = 30_000;

export interface TaggedNotification extends SiteNotification {
  audience: NotificationAudience;
  /** chave única entre as duas listas (cliente e loja têm ids próprios) */
  key: string;
}

/**
 * Avisos não lidos do usuário logado (e, se for admin, os da loja também).
 * Polling leve: a cada 30 s com a aba visível, na hora ao voltar pra aba e
 * logo depois do login. Sem aba visível não pergunta nada (bateria/dados).
 */
export function useSiteNotifications(token: string | null, enabled: boolean, includeAdmin: boolean) {
  const [items, setItems] = useState<TaggedNotification[]>([]);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (!enabled || busy.current || document.visibilityState === "hidden") return;
    busy.current = true;
    try {
      const audiences: NotificationAudience[] = includeAdmin ? ["admin", "customer"] : ["customer"];
      const results = await Promise.allSettled(audiences.map((a) => getUnreadNotifications(token, a)));
      const merged: TaggedNotification[] = [];
      results.forEach((r, i) => {
        if (r.status !== "fulfilled") return;
        for (const n of r.value.notifications) {
          merged.push({ ...n, audience: audiences[i], key: `${audiences[i]}-${n.id}` });
        }
      });
      merged.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      setItems(merged);
    } finally {
      busy.current = false;
    }
  }, [token, enabled, includeAdmin]);

  useEffect(() => {
    if (!enabled) {
      setItems([]);
      return;
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), EVERY_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [enabled, refresh]);

  /** Some da tela na hora e avisa a API (se falhar, volta no próximo ciclo). */
  const markRead = useCallback(
    (targets: TaggedNotification[]) => {
      if (targets.length === 0) return;
      const keys = new Set(targets.map((t) => t.key));
      setItems((prev) => prev.filter((n) => !keys.has(n.key)));
      for (const audience of ["customer", "admin"] as const) {
        const ids = targets.filter((t) => t.audience === audience).map((t) => t.id);
        if (ids.length) void markNotificationsRead(token, audience, ids).catch(() => undefined);
      }
    },
    [token],
  );

  return { items, markRead, refresh };
}
