"use client";

import { useEffect, useMemo, useState } from "react";
import { Package } from "lucide-react";
import { ApiError } from "@/lib/apiClient";
import { getShippingPackage, saveShippingPackage, type ShippingPackage } from "@/lib/backend/integrations";
import { AdminButton, LoadError, Loading, Panel, inputClass } from "./ui";
import { useAdminData } from "./useAdminData";

/**
 * Embalagem de envio: o peso e as medidas que o frete soma em todo pedido
 * (uma vez por saco). Peso de cada peça fica no produto, por tamanho.
 * Mesma conta da API (`melhor_envio.build_package`) na simulação abaixo.
 */
const FIELDS: { key: keyof ShippingPackage; label: string; hint: string }[] = [
  { key: "weightGrams", label: "Peso (g)", hint: "saco + cartão + adesivos" },
  { key: "widthCm", label: "Largura (cm)", hint: "" },
  { key: "lengthCm", label: "Altura (cm)", hint: "saco em pé" },
  { key: "heightCm", label: "Profundidade (cm)", hint: "sanfona" },
];

// exemplos pra simulação: camiseta M 280 g / G 300 g, ~3 cm dobrada
const SAMPLE = { grams: 300, thickness: 3 };

export function ShippingPackagePanel() {
  const { data, error, token } = useAdminData(getShippingPackage);
  const [form, setForm] = useState<Record<keyof ShippingPackage, string> | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setForm(Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])) as Record<keyof ShippingPackage, string>);
  }, [data]);

  const parsed = useMemo(() => {
    if (!form) return null;
    const n = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, Number(v)])) as unknown as ShippingPackage;
    return Object.values(n).every((v) => Number.isFinite(v)) ? n : null;
  }, [form]);

  if (error) return <LoadError error={error} feature="A embalagem" />;
  if (!form) return <Loading />;

  async function save() {
    if (!token || !parsed) return;
    setSaving(true);
    setStatus(null);
    try {
      const saved = await saveShippingPackage(token, parsed);
      setForm(Object.fromEntries(Object.entries(saved).map(([k, v]) => [k, String(v)])) as Record<keyof ShippingPackage, string>);
      setStatus("Salvo! As próximas cotações já usam esses valores.");
    } catch (err) {
      setStatus(err instanceof ApiError ? err.message : "Não deu pra salvar.");
    } finally {
      setSaving(false);
    }
  }

  const perBag = parsed ? Math.max(1, Math.floor(parsed.heightCm / SAMPLE.thickness)) : 1;

  return (
    <Panel className="flex flex-col gap-4 p-6 lg:col-span-2">
      <div className="flex items-center gap-2">
        <Package className="size-5" aria-hidden />
        <h2 className="font-sans uppercase ~text-lg/xl">Embalagem de envio</h2>
      </div>
      <p className="text-sm text-zinc-600">
        Somada no frete uma vez por saco, junto com o peso de cada peça (cadastrado no produto, por tamanho). Trocou de embalagem? Atualize aqui.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {FIELDS.map((f) => (
          <label key={f.key} className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wide">
            {f.label}
            <input
              className={inputClass}
              value={form[f.key]}
              onChange={(e) => setForm((cur) => cur && { ...cur, [f.key]: e.target.value.replace(/\D/g, "") })}
              inputMode="numeric"
            />
            {f.hint && <span className="font-normal normal-case tracking-normal text-zinc-500">{f.hint}</span>}
          </label>
        ))}
      </div>

      {parsed && (
        <div className="border-2 border-dashed border-black/30 p-3 text-sm">
          <p className="mb-2 font-bold uppercase text-xs tracking-wide">Simulação (camiseta de {SAMPLE.grams} g, {SAMPLE.thickness} cm dobrada)</p>
          <ul className="grid grid-cols-2 gap-1 font-mono text-xs sm:grid-cols-4">
            {[1, 2, 3, 4].map((qty) => {
              const bags = Math.max(1, Math.ceil((qty * Math.min(SAMPLE.thickness, parsed.heightCm)) / parsed.heightCm));
              const grams = qty * SAMPLE.grams + bags * parsed.weightGrams;
              return (
                <li key={qty}>
                  {qty} {qty === 1 ? "peça" : "peças"}: <strong>{(grams / 1000).toLocaleString("pt-BR")} kg</strong>
                  {bags > 1 ? ` · ${bags} sacos` : ""}
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-zinc-500">Cabem {perBag} por saco. Abaixo de 5 kg o frete é cobrado pelo peso real (Correios, Jadlog e Loggi).</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <AdminButton tone="red" onClick={save} disabled={saving || !parsed}>
          {saving ? "Salvando..." : "Salvar embalagem"}
        </AdminButton>
        {status && <span className="text-sm">{status}</span>}
      </div>
    </Panel>
  );
}
