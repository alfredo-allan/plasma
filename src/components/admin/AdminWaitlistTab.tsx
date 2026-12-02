"use client";

import { BellRing, Flame, UserCheck } from "lucide-react";
import { getAdminWaitlist, getWaitlistSummary, type WaitlistEntry } from "@/lib/backend/waitlist";
import { formatDate } from "@/components/store/orderLabels";
import { Empty, LoadError, Loading, Panel, PanelTitle } from "./ui";
import { useAdminData } from "./useAdminData";

const CATEGORY_LABEL: Record<string, string> = { camisetas: "Camisetas", bermudas: "Bermudas", calcas: "Calças", moletons: "Moletons" };

/**
 * Termômetro do lançamento: quantas pessoas demonstraram interesse em cada
 * produto (e em qual tamanho) - inclui produto "Em breve" que ainda não tem
 * ninguém, pra saber o que precisa de mais divulgação.
 */
function InterestSummary() {
  const { data, error } = useAdminData(getWaitlistSummary);
  if (error) return null;
  if (!data) return <Loading />;
  const max = Math.max(1, ...data.items.map((i) => i.total));
  const categories = Object.entries(data.byCategory).sort((a, b) => b[1] - a[1]);

  return (
    <Panel>
      <PanelTitle action={<span className="text-sm font-bold">{data.total} interesse{data.total === 1 ? "" : "s"} no total</span>}>
        <span className="flex items-center gap-2">
          <Flame className="size-5 text-brand-plasma" /> Termômetro do lançamento
        </span>
      </PanelTitle>
      {categories.length > 0 && (
        <p className="flex flex-wrap gap-2 border-b border-black/10 px-5 py-3 text-xs">
          {categories.map(([cat, n]) => (
            <span key={cat} className="border-2 border-black px-2 py-0.5 font-bold">
              {CATEGORY_LABEL[cat] ?? cat}: {n}
            </span>
          ))}
        </p>
      )}
      {data.items.length === 0 ? (
        <Empty>Nenhum produto em pré-lançamento nem interesse registrado ainda.</Empty>
      ) : (
        <ul data-testid="interest-summary">
          {data.items.map((item) => (
            <li key={item.productId} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-black/10 px-5 py-3 text-sm last:border-b-0">
              <span className="min-w-0 flex-1">
                <strong>{item.productTitle ?? item.productId}</strong>{" "}
                {item.availability === "coming_soon" && <span className="ml-1 bg-black px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">Em breve</span>}
                <span className="mt-1 block h-2 w-full max-w-sm bg-black/10">
                  <span className="block h-full bg-brand-plasma" style={{ width: `${(item.total / max) * 100}%` }} />
                </span>
              </span>
              <span className="text-xs text-zinc-600">
                {Object.entries(item.bySize)
                  .sort((a, b) => b[1] - a[1])
                  .map(([s, n]) => `${s === "Qualquer" ? "Qualquer tam." : `Tam. ${s}`}: ${n}`)
                  .join(" · ") || "ninguém ainda"}
              </span>
              <span className="w-24 text-right font-sans text-lg">{item.total}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/**
 * Aba "Interesse" - quem pediu aviso de cada produto ("Em breve" ou
 * esgotado). O e-mail de "chegou" sai sozinho quando o produto vira
 * comprável (Produtos: marcar "à venda" com estoque / Estoque: repor um
 * zerado), e a fila daquele produto é limpa.
 */
export function AdminWaitlistTab() {
  const { data, error } = useAdminData((t) => getAdminWaitlist(t));
  if (error) return <LoadError error={error} feature="A lista de espera" />;
  if (!data) return <Loading />;

  const byProduct = new Map<string, { title: string; entries: WaitlistEntry[] }>();
  for (const e of data) {
    const group = byProduct.get(e.productId) ?? { title: e.productTitle ?? e.productId, entries: [] };
    group.entries.push(e);
    byProduct.set(e.productId, group);
  }
  const groups = [...byProduct.entries()].sort((a, b) => b[1].entries.length - a[1].entries.length);

  return (
    <div className="flex flex-col gap-5">
      <InterestSummary />
      <p className="flex items-start gap-2 border-2 border-black bg-white p-4 text-sm">
        <BellRing className="mt-0.5 size-4 shrink-0 text-brand-plasma" />
        <span>
          O aviso sai <strong>automaticamente</strong> quando o produto vira comprável: em <em>Produtos</em>, marcar &quot;À venda&quot; com estoque,
          ou em <em>Estoque</em>, repor um item zerado. Sem SMTP configurado no backend, o e-mail só aparece no log do servidor.
        </span>
      </p>
      {groups.length === 0 ? (
        <Panel>
          <Empty>Ninguém na lista de espera no momento.</Empty>
        </Panel>
      ) : (
        groups.map(([productId, { title, entries }]) => (
          <Panel key={productId}>
            <PanelTitle action={<span className="text-sm font-bold text-brand-plasma">{entries.length} esperando</span>}>{title}</PanelTitle>
            <ul>
              {entries.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-black/10 px-5 py-2.5 text-sm last:border-b-0">
                  <span className="min-w-0 flex-1 truncate">
                    <strong>{e.name ?? "Visitante"}</strong> <span className="text-zinc-500">· {e.email}</span>
                  </span>
                  {e.hasAccount && (
                    <span className="flex items-center gap-1 text-xs text-emerald-700">
                      <UserCheck className="size-3.5" /> tem conta
                    </span>
                  )}
                  <span className="text-xs">{e.size ? `Tam. ${e.size}` : "Qualquer tamanho"}</span>
                  <span className="text-xs text-zinc-500">{formatDate(e.createdAt)}</span>
                </li>
              ))}
            </ul>
          </Panel>
        ))
      )}
    </div>
  );
}
