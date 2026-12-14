"use client";

import { useEffect, useState } from "react";
import { ExternalLink, MapPin } from "lucide-react";
import { listPostingPoints, mapsUrl, pinPostingPoint, type CarrierPostingPoints } from "@/lib/backend/postingPoints";
import { Empty, LoadError, Loading, Panel, PanelTitle } from "./ui";

/** Integrações -> Pontos de postagem: as unidades de cada transportadora perto
 * da loja, e qual a loja usa (vai na compra da etiqueta). */
export function PostingPointsPanel({ token }: { token: string }) {
  const [data, setData] = useState<CarrierPostingPoints[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    listPostingPoints(token)
      .then((r) => setData(r.carriers))
      .catch(setError);
  }, [token]);

  async function pin(c: CarrierPostingPoints, agencyId: string) {
    setSaving(String(c.companyId));
    try {
      await pinPostingPoint(token, c.companyId, agencyId || null);
      setData((cur) => cur?.map((x) => (x.companyId === c.companyId ? { ...x, pinnedAgencyId: agencyId || null } : x)) ?? cur);
    } finally {
      setSaving(null);
    }
  }

  return (
    <Panel>
      <PanelTitle>
        <span className="flex items-center gap-2">
          <MapPin className="size-5 text-brand-plasma" /> Pontos de postagem
        </span>
      </PanelTitle>
      <p className="border-b border-black/10 px-5 py-3 text-xs text-zinc-600">
        Onde levar os pacotes, perto da loja (Sacomã, CEP 04236-052). Jadlog e Azul exigem a unidade na compra da etiqueta; sem escolha, vai a
        mais perto. A Loggi faz coleta.
      </p>
      {error ? (
        <LoadError error={error} feature="os pontos de postagem" />
      ) : !data ? (
        <Loading />
      ) : data.length === 0 ? (
        <Empty>O Melhor Envio não respondeu a lista de transportadoras agora.</Empty>
      ) : (
        <ul>
          {data.map((c) => {
            const pinned = c.agencies.find((a) => String(a.id) === String(c.pinnedAgencyId));
            const shown = pinned ?? c.agencies[0];
            return (
              <li key={c.companyId} className="flex flex-col gap-2 border-b border-black/10 px-5 py-4 text-sm last:border-b-0" data-testid="posting-carrier">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="uppercase">{c.carrier}</strong>
                  <span className="text-xs text-zinc-500">{c.required ? "unidade obrigatória" : c.agencies.length ? "unidade opcional" : "coleta / qualquer ponto"}</span>
                </div>
                {c.agencies.length > 0 && (
                  <>
                    <select
                      value={pinned ? String(pinned.id) : ""}
                      disabled={saving === String(c.companyId)}
                      onChange={(e) => void pin(c, e.target.value)}
                      className="w-full border-2 border-black bg-white px-2 py-2 text-sm"
                      aria-label={`Unidade de postagem da ${c.carrier}`}
                    >
                      <option value="">Automático (a mais perto)</option>
                      {c.agencies.map((a) => (
                        <option key={a.id} value={String(a.id)}>
                          {a.name} - {a.address}
                          {a.distanceKm != null ? ` (${a.distanceKm.toLocaleString("pt-BR")} km)` : ""}
                        </option>
                      ))}
                    </select>
                    {shown && (
                      <a href={mapsUrl(shown)} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1 text-xs font-bold underline">
                        {shown.name} no mapa <ExternalLink className="size-3" />
                      </a>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
