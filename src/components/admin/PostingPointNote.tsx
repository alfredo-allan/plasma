"use client";

import { useEffect, useState } from "react";
import { ExternalLink, MapPin, Truck } from "lucide-react";
import { getOrderPostingPoint, mapsUrl, type OrderPostingPoint } from "@/lib/backend/postingPoints";

/**
 * "Postar em: Jadlog · R. Marcos Portugal, 269 · 1,2 km · mapa" - ao lado do
 * botão da etiqueta. Jadlog/Azul precisam da unidade NA COMPRA da etiqueta;
 * a Loggi faz coleta (o Melhor Envio mostra na própria etiqueta).
 */
export function PostingPointNote({ token, orderId }: { token: string; orderId: string }) {
  const [point, setPoint] = useState<OrderPostingPoint | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    getOrderPostingPoint(token, orderId)
      .then((p) => alive && setPoint(p))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [token, orderId]);

  if (failed || !point || point.mode === "sem_envio") return null;

  return (
    <div className="flex items-start gap-2 border-2 border-black bg-white p-3 text-sm" data-testid="posting-point">
      {point.mode === "coleta" ? <Truck className="mt-0.5 size-4 shrink-0 text-brand-plasma" /> : <MapPin className="mt-0.5 size-4 shrink-0 text-brand-plasma" />}
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-xs font-bold uppercase tracking-wide text-zinc-500">
          {point.carrier} · {point.mode === "coleta" ? "coleta" : point.pinned ? "postar na sua unidade" : "postar na unidade mais perto"}
        </span>
        {point.mode === "coleta" ? (
          <span>A transportadora busca na loja (ou ponto Loggi) - as instruções vêm na etiqueta.</span>
        ) : point.agency ? (
          <>
            <strong className="truncate">{point.agency.name}</strong>
            <span className="text-zinc-600">
              {[point.agency.address, point.agency.district].filter(Boolean).join(" · ")}
              {point.agency.distanceKm != null ? ` · ${point.agency.distanceKm.toLocaleString("pt-BR")} km da loja` : ""}
            </span>
            <a href={mapsUrl(point.agency)} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1 text-xs font-bold underline">
              Abrir no mapa <ExternalLink className="size-3" />
            </a>
          </>
        ) : (
          <span className="font-bold text-brand-plasma">Nenhuma unidade perto encontrada - escolha uma em Integrações → Pontos de postagem.</span>
        )}
      </div>
    </div>
  );
}
