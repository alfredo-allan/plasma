"use client";

import { useEffect, useRef, useState } from "react";
import { getPaymentStatus, type PaymentStatus } from "@/lib/backend/orders";

const EVERY_MS = 3000;
const GIVE_UP_AFTER_MS = 30 * 60 * 1000; // depois disso o QR do Pix já é velho - para de perguntar

/**
 * Confirmação ao vivo: pergunta à API "já caiu?" a cada 3 s enquanto o
 * pagamento estiver pendente. Pausa com a aba em segundo plano (bateria e
 * dados no celular) e confere NA HORA quando a pessoa volta - o caso comum
 * é pagar no app do banco e voltar pro navegador. Para sozinho quando
 * aprova/recusa ou depois de 30 min.
 */
export function usePaymentStatus(token: string | null, orderId: string | null, enabled = true) {
  const [status, setStatus] = useState<PaymentStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const startedAt = useRef(Date.now());

  useEffect(() => {
    if (!token || !orderId || !enabled) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    startedAt.current = Date.now();

    async function tick() {
      if (stopped) return;
      if (document.visibilityState === "hidden") return; // volta no visibilitychange
      setChecking(true);
      try {
        const s = await getPaymentStatus(token!, orderId!);
        if (stopped) return;
        setStatus(s);
        if (s.paymentStatus !== "pending") return; // terminou: não agenda mais
      } catch {
        /* sem internet por um instante - tenta de novo no próximo ciclo */
      } finally {
        if (!stopped) setChecking(false);
      }
      if (Date.now() - startedAt.current > GIVE_UP_AFTER_MS) return;
      timer = setTimeout(tick, EVERY_MS);
    }

    function onVisible() {
      if (document.visibilityState === "visible") {
        clearTimeout(timer);
        void tick();
      }
    }

    void tick();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [token, orderId, enabled]);

  return { status, checking, paid: status?.paid ?? false, failed: status?.paymentStatus === "rejected" };
}
