"use client";

import { useState } from "react";
import { Truck } from "lucide-react";
import { ApiError } from "@/lib/apiClient";
import { diagnoseShipping, type ShippingDiagnosis } from "@/lib/backend/integrations";
import { formatBRL } from "@/lib/shop/format";
import { rankShipping, SHIPPING_TAG_LABEL } from "@/lib/shop/bestShipping";
import { AdminButton, Panel, inputClass } from "./ui";

/**
 * "Testar frete": cota 1 camiseta (embalada) pra um CEP e mostra TUDO - as
 * opções que o cliente vê e as transportadoras que o Melhor Envio recusou,
 * com o motivo. É assim que se descobre por que os Correios não aparecem.
 */
export function ShippingDiagnosePanel({ token }: { token: string }) {
  const [cep, setCep] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ShippingDiagnosis | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      setResult(await diagnoseShipping(token, cep));
    } catch (err) {
      setResult(null);
      setError(err instanceof ApiError ? err.message : "Não deu pra cotar agora.");
    } finally {
      setBusy(false);
    }
  }

  const ranked = result ? rankShipping(result.options, (o) => o.price, (o) => o.estimatedDays) : null;
  const tagsOf = (id: string) => ranked?.best.find((b) => b.item.id === id)?.tags ?? [];

  return (
    <Panel className="flex flex-col gap-4 p-6 lg:col-span-2">
      <div className="flex items-center gap-2">
        <Truck className="size-5" aria-hidden />
        <h2 className="font-sans uppercase ~text-lg/xl">Testar frete</h2>
      </div>
      <p className="text-sm text-zinc-600">
        Cota 1 camiseta embalada pro CEP e mostra também as transportadoras que o Melhor Envio recusou - com o motivo.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wide">
          CEP de destino
          <input
            className={inputClass}
            value={cep}
            onChange={(e) => setCep(e.target.value.replace(/\D/g, "").slice(0, 8).replace(/^(\d{5})(\d)/, "$1-$2"))}
            inputMode="numeric"
            placeholder="01310-100"
          />
        </label>
        <AdminButton tone="red" onClick={run} disabled={busy || cep.replace(/\D/g, "").length !== 8}>
          {busy ? "Cotando..." : "Testar"}
        </AdminButton>
      </div>
      {error && <p className="border-2 border-brand-plasma p-3 text-sm text-brand-plasma">{error}</p>}
      {result && (
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide">
              Disponíveis ({result.options.length}) · pacote {result.package.weight.toLocaleString("pt-BR")} kg
            </p>
            <ul className="flex flex-col gap-1.5 text-sm">
              {[...result.options]
                .sort((a, b) => a.price - b.price)
                .map((o) => (
                  <li key={o.id} className="flex justify-between gap-2 border-b border-black/10 pb-1.5">
                    <span>
                      <strong>{o.carrier}</strong> {o.service} · {o.estimatedDays}d
                      {tagsOf(o.id).map((t) => (
                        <span key={t} className="ml-1.5 border border-black bg-brand-pink px-1 font-mono text-[10px] font-bold uppercase">
                          {SHIPPING_TAG_LABEL[t]}
                        </span>
                      ))}
                    </span>
                    <span className="font-bold">{formatBRL(Math.round(o.price * 100))}</span>
                  </li>
                ))}
            </ul>
          </div>
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide">Recusadas ({result.unavailable.length})</p>
            {result.unavailable.length === 0 ? (
              <p className="text-sm text-zinc-500">Nenhuma - todas as transportadoras da conta responderam.</p>
            ) : (
              <ul className="flex flex-col gap-1.5 text-sm">
                {result.unavailable.map((u, i) => (
                  <li key={i} className="border-b border-black/10 pb-1.5">
                    <strong>{u.carrier}</strong> {u.service}
                    <span className="block text-xs text-brand-plasma">{u.reason}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}
