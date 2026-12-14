"use client";

import { useEffect, useState } from "react";
import { Truck } from "lucide-react";
import { ApiError } from "@/lib/apiClient";
import { getFreeShippingSettings, saveFreeShippingSettings } from "@/lib/backend/integrations";
import { AdminButton, LoadError, Loading, Panel, inputClass } from "./ui";
import { useAdminData } from "./useAdminData";

/**
 * Frete grátis: liga/desliga e teto em R$. A opção mais barata da cotação
 * sai de graça até o teto; acima dele o cliente paga só o que passar.
 */
export function FreeShippingPanel() {
  const { data, error, token } = useAdminData(getFreeShippingSettings);
  const [enabled, setEnabled] = useState(false);
  const [cap, setCap] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) {
      setEnabled(data.enabled);
      setCap(data.capReais.toFixed(2).replace(".", ","));
    }
  }, [data]);

  if (error) return <LoadError error={error} feature="O frete grátis" />;
  if (!data) return <Loading />;

  const capNumber = Number(cap.replace(/\./g, "").replace(",", "."));
  const capOk = Number.isFinite(capNumber) && capNumber > 0 && capNumber <= 500;

  async function save() {
    if (!token || !capOk) return;
    setSaving(true);
    setStatus(null);
    try {
      const saved = await saveFreeShippingSettings(token, { enabled, capReais: capNumber });
      setEnabled(saved.enabled);
      setCap(saved.capReais.toFixed(2).replace(".", ","));
      setStatus(saved.enabled ? "Salvo! O site já mostra frete grátis." : "Salvo! Frete grátis desligado - o cliente volta a pagar o frete.");
    } catch (err) {
      setStatus(err instanceof ApiError ? err.message : "Não deu pra salvar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel className="flex flex-col gap-4 p-6">
      <div className="flex items-center gap-2">
        <Truck className="size-5" aria-hidden />
        <h2 className="font-sans uppercase ~text-lg/xl">Frete grátis</h2>
      </div>
      <p className="text-sm text-zinc-600">
        O envio mais barato sai de graça para o cliente até o teto. Se o frete passar do teto, o cliente paga só a diferença.
      </p>
      <label className="flex items-center gap-2 text-sm font-bold">
        <input type="checkbox" className="size-4 accent-black" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        Frete grátis ligado
      </label>
      <label className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wide">
        Teto por pedido (R$)
        <input
          className={inputClass}
          value={cap}
          onChange={(e) => setCap(e.target.value.replace(/[^\d,.]/g, ""))}
          inputMode="decimal"
          aria-invalid={!capOk}
        />
        <span className="font-normal normal-case tracking-normal text-zinc-500">De R$ 0,01 a R$ 500,00.</span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <AdminButton tone="red" disabled={saving || !capOk} onClick={save}>
          {saving ? "Salvando…" : "Salvar"}
        </AdminButton>
        {status && <p className="text-sm">{status}</p>}
      </div>
    </Panel>
  );
}
