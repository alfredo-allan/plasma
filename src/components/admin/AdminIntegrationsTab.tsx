"use client";

import { useState } from "react";
import { CheckCircle2, CircleDashed, ExternalLink } from "lucide-react";
import { connectMelhorEnvio, getIntegrations } from "@/lib/backend/integrations";
import { ApiError } from "@/lib/apiClient";
import { AdminButton, LoadError, Loading, Panel } from "./ui";
import { useAdminData } from "./useAdminData";
import { ShippingPackagePanel } from "./ShippingPackagePanel";
import { ShippingDiagnosePanel } from "./ShippingDiagnosePanel";
import { PostingPointsPanel } from "./PostingPointsPanel";
import { FreeShippingPanel } from "./FreeShippingPanel";
import { ShippingSenderPanel } from "./ShippingSenderPanel";

/**
 * Aba "Integrações" - Mercado Pago (pagamento) e Melhor Envio (frete e
 * etiqueta). As chaves ficam SÓ no `.env` do backend (nunca no navegador);
 * aqui o admin vê o que está ligado e, no Melhor Envio, autoriza a conta.
 */
export function AdminIntegrationsTab() {
  const { data, error, token } = useAdminData(getIntegrations);
  const [message, setMessage] = useState<string | null>(null);
  if (error) return <LoadError error={error} feature="As integrações" />;
  if (!data) return <Loading />;

  async function connect() {
    if (!token) return;
    try {
      const { authorizeUrl } = await connectMelhorEnvio(token);
      window.location.href = authorizeUrl;
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : "Não deu pra iniciar a conexão.");
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {data.map((i) => (
        <Panel key={i.id} className="flex flex-col gap-4 p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-sans uppercase ~text-lg/xl">{i.name}</h2>
            {i.connected ? (
              <span className="flex items-center gap-1.5 text-sm font-bold text-emerald-700">
                <CheckCircle2 className="size-5" /> Conectado · {i.mode}
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-sm font-bold text-zinc-500">
                <CircleDashed className="size-5" /> Modo simulado
              </span>
            )}
          </div>
          <p className="text-sm text-zinc-600">
            {i.id === "mercado_pago"
              ? "PIX, cartão e boleto. Sem as chaves, o checkout gera pagamentos de teste (nada é cobrado)."
              : "Cotação de frete no checkout e compra de etiqueta no pedido. Sem conexão, a cotação é simulada."}
          </p>
          <div className="text-xs">
            <p className="mb-1 font-bold uppercase">Variáveis no .env do backend</p>
            <ul className="flex flex-wrap gap-1.5">
              {i.requiredEnvVars.map((v) => (
                <li key={v}>
                  <code className="border border-black/20 bg-brand-gray px-1.5 py-0.5">{v}</code>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-zinc-500">
              Webhook: <code>{i.webhookPath}</code>
            </p>
          </div>
          <div className="mt-auto flex flex-wrap items-center gap-3">
            {i.id === "melhor_envio" && (
              <AdminButton tone="red" onClick={connect}>
                {i.connected ? "Reconectar conta" : "Conectar conta do Melhor Envio"}
              </AdminButton>
            )}
            <a href={i.docsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm underline">
              Documentação <ExternalLink className="size-3.5" />
            </a>
          </div>
        </Panel>
      ))}
      {message && <p className="border-2 border-brand-plasma p-3 text-sm lg:col-span-2">{message}</p>}
      <FreeShippingPanel />
      <ShippingSenderPanel />
      <ShippingPackagePanel />
      {token && <ShippingDiagnosePanel token={token} />}
      {token && <PostingPointsPanel token={token} />}
    </div>
  );
}
