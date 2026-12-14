"use client";

import { Building2 } from "lucide-react";
import { getShippingOverview } from "@/lib/backend/integrations";
import { LoadError, Loading, Panel } from "./ui";
import { useAdminData } from "./useAdminData";

/**
 * Só leitura: remetente que vai impresso na etiqueta (vem do .env do
 * servidor, documento e telefone mascarados) e as transportadoras da loja.
 */
export function ShippingSenderPanel() {
  const { data, error } = useAdminData(getShippingOverview);
  if (error) return <LoadError error={error} feature="O remetente" />;
  if (!data) return <Loading />;
  const s = data.sender;
  const street = [s.street, s.number].filter(Boolean).join(", ");
  const rows: [string, string | null][] = [
    ["Nome", s.name],
    ["CPF/CNPJ", s.document],
    ["Telefone", s.phone],
    ["E-mail", s.email],
    ["Endereço", [street, s.complement].filter(Boolean).join(" - ") || null],
    ["Bairro", s.district],
    ["Cidade", [s.city, s.state].filter(Boolean).join("/") || null],
    ["CEP", s.postalCode],
  ];

  return (
    <Panel className="flex flex-col gap-4 p-6">
      <div className="flex items-center gap-2">
        <Building2 className="size-5" aria-hidden />
        <h2 className="font-sans uppercase ~text-lg/xl">Remetente da etiqueta</h2>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-bold">{label}</dt>
            <dd className={value ? undefined : "text-brand-plasma"}>{value || "não configurado"}</dd>
          </div>
        ))}
      </dl>
      {s.missing.length > 0 && (
        <p className="border-2 border-brand-plasma p-3 text-sm">
          Falta no .env do servidor: <strong>{s.missing.join(", ")}</strong>. Sem isso a etiqueta não sai.
        </p>
      )}
      <p className="text-xs text-zinc-500">Para mudar, edite as linhas STORE_SENDER_* no .env do servidor e reinicie a API.</p>
      <div className="text-sm">
        <p className="mb-1.5 font-bold">Transportadoras da loja</p>
        <ul className="flex flex-wrap gap-1.5">
          {data.carriers.map((c) => (
            <li key={c} className="border-2 border-black bg-white px-2 py-0.5 text-xs font-bold uppercase">
              {c}
            </li>
          ))}
        </ul>
        <p className="mt-1.5 text-xs text-zinc-500">O checkout cota só estas e escolhe sozinho a mais barata.</p>
      </div>
    </Panel>
  );
}
