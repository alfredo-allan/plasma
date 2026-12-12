"use client";

import clsx from "clsx";
import Link from "next/link";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { ApiError } from "@/lib/apiClient";
import { listAdminReturns, updateAdminReturn, type ReturnRequest, type ReturnStatus } from "@/lib/backend/returns";
import { formatDate } from "@/components/store/orderLabels";
import { AdminButton, Empty, LoadError, Loading, Panel, PanelTitle, inputClass, money } from "./ui";
import { useAdminData } from "./useAdminData";

/**
 * Trocas e devoluções pedidas pelos clientes (na página do pedido).
 * Fluxo: solicitada -> aprovada (cola o link da etiqueta quando o frete é da
 * loja) -> postada -> recebida -> concluída (com o valor reembolsado). O
 * reembolso em si é feito no Mercado Pago; aqui só registra e avisa o
 * cliente (e-mail + aviso no site a cada passo).
 */
const NEXT: Partial<Record<ReturnStatus, { to: ReturnStatus; label: string }[]>> = {
  solicitada: [
    { to: "aprovada", label: "Aprovar" },
    { to: "recusada", label: "Recusar" },
  ],
  aprovada: [
    { to: "postada", label: "Marcar postada" },
    { to: "recebida", label: "Chegou na loja" },
  ],
  postada: [{ to: "recebida", label: "Chegou na loja" }],
  recebida: [{ to: "concluida", label: "Concluir" }],
};

const FILTERS = [
  { id: "abertas", label: "Em aberto" },
  { id: "todas", label: "Todas" },
] as const;

function ReturnRow({ ret, token, onSaved }: { ret: ReturnRequest; token: string; onSaved: () => void }) {
  const [label, setLabel] = useState(ret.returnLabelUrl ?? "");
  const [tracking, setTracking] = useState(ret.returnTrackingCode ?? "");
  const [note, setNote] = useState(ret.adminNote ?? "");
  const [refund, setRefund] = useState(ret.refundAmount != null ? String(ret.refundAmount) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (status?: ReturnStatus) => {
    setBusy(true);
    setError(null);
    try {
      const refundNum = refund.trim() ? Number(refund.replace(",", ".")) : null;
      if (refundNum !== null && Number.isNaN(refundNum)) throw new Error("Valor de reembolso inválido.");
      await updateAdminReturn(token, ret.id, {
        ...(status ? { status } : {}),
        returnLabelUrl: label.trim(),
        returnTrackingCode: tracking.trim(),
        adminNote: note.trim(),
        refundAmount: refundNum,
      });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : "Não deu pra salvar.");
    } finally {
      setBusy(false);
    }
  };

  const open = !["concluida", "recusada", "cancelada"].includes(ret.status);

  return (
    <li className="flex flex-col gap-3 border-b border-black/10 px-5 py-4 text-sm last:border-b-0" data-testid="admin-return">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Link href="/admin?aba=pedidos" className="font-mono font-bold underline">
          {ret.orderId}
        </Link>
        <span className="font-bold">{ret.kindLabel}</span>
        <span className={clsx("px-2 py-0.5 text-xs font-bold", open ? "bg-brand-plasma text-white" : "bg-brand-gray")}>{ret.statusLabel}</span>
        <span className={clsx("border-2 border-black px-2 py-0.5 text-xs font-bold", ret.shippingPayer === "loja" && "bg-black text-white")}>
          Frete: {ret.shippingPayer === "loja" ? "loja paga" : "cliente paga"}
        </span>
        <span className="ml-auto text-xs text-zinc-500">{formatDate(ret.createdAt)}</span>
      </div>
      <p className="text-xs text-zinc-600">
        {ret.customerName} · {ret.customerEmail}
        {ret.orderTotal != null ? ` · pedido ${money(ret.orderTotal)}` : ""}
      </p>
      <ul className="text-xs">
        {ret.items.map((i) => (
          <li key={i.orderItemId}>
            • {i.title} · Tam. {i.size} · {i.quantity}×
            {i.newSize || i.newColor ? <strong> → {[i.newSize, i.newColor].filter(Boolean).join(" / ")}</strong> : null}
          </li>
        ))}
      </ul>
      <p className="border-l-4 border-black bg-brand-gray px-3 py-2">“{ret.reason}”</p>

      {open && (
        <div className="grid gap-2 sm:grid-cols-2">
          {ret.shippingPayer === "loja" && (
            <label className="flex flex-col gap-1 text-xs font-bold">
              Link da etiqueta (Melhor Envio, PDF)
              <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="https://..." className={inputClass} />
            </label>
          )}
          <label className="flex flex-col gap-1 text-xs font-bold">
            Rastreio da volta
            <input value={tracking} onChange={(e) => setTracking(e.target.value)} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold sm:col-span-2">
            Recado pro cliente (obrigatório pra recusar)
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} className={inputClass} />
          </label>
          {["recebida", "aprovada", "postada"].includes(ret.status) && ret.kind !== "troca" && (
            <label className="flex flex-col gap-1 text-xs font-bold">
              Valor reembolsado (R$)
              <input value={refund} onChange={(e) => setRefund(e.target.value)} inputMode="decimal" className={inputClass} />
            </label>
          )}
        </div>
      )}
      {!open && ret.refundAmount != null && <p>Reembolsado: {money(ret.refundAmount)}</p>}
      {!open && ret.adminNote && <p className="text-xs">Recado: {ret.adminNote}</p>}

      {open && (
        <div className="flex flex-wrap gap-2">
          {(NEXT[ret.status] ?? []).map((n) => (
            <AdminButton key={n.to} tone={n.to === "recusada" ? "light" : "red"} disabled={busy} onClick={() => void save(n.to)}>
              {n.label}
            </AdminButton>
          ))}
          <AdminButton tone="light" disabled={busy} onClick={() => void save()}>
            Salvar dados
          </AdminButton>
        </div>
      )}
      {error && <p className="text-xs font-bold text-brand-plasma">{error}</p>}
    </li>
  );
}

export function AdminReturnsTab() {
  const { data, error, reload, token } = useAdminData(listAdminReturns);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("abertas");
  if (error) return <LoadError error={error} feature="as trocas e devoluções" />;
  if (!data || !token) return <Loading />;
  const list = filter === "abertas" ? data.requests.filter((r) => ["solicitada", "aprovada", "postada", "recebida"].includes(r.status)) : data.requests;

  return (
    <div className="flex flex-col gap-6">
      <Panel>
        <PanelTitle
          action={
            <div className="flex gap-2">
              {FILTERS.map((f) => (
                <AdminButton key={f.id} tone={filter === f.id ? "dark" : "light"} onClick={() => setFilter(f.id)}>
                  {f.label}
                  {f.id === "abertas" ? ` (${data.open})` : ""}
                </AdminButton>
              ))}
            </div>
          }
        >
          <span className="flex items-center gap-2">
            <RotateCcw className="size-5 text-brand-plasma" /> Trocas e devoluções
          </span>
        </PanelTitle>
        <p className="border-b border-black/10 px-5 py-3 text-xs text-zinc-600">
          Desistência (7 dias) e defeito (90 dias): <strong>frete por conta da loja</strong> - gere a etiqueta reversa no Melhor Envio (origem:
          cliente, destino: loja) e cole o link aqui. Troca de tamanho/cor: {data.policy.exchangeDays} dias, frete por conta do{" "}
          <strong>{data.policy.exchangeShippingPayer === "loja" ? "loja" : "cliente"}</strong>. O estorno é feito no Mercado Pago; aqui você
          registra o valor.
        </p>
        {list.length === 0 ? <Empty>Nenhuma troca ou devolução {filter === "abertas" ? "em aberto" : "ainda"}.</Empty> : (
          <ul>
            {list.map((r) => (
              <ReturnRow key={`${r.id}-${r.updatedAt}`} ret={r} token={token} onSaved={reload} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
