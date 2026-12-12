"use client";

import clsx from "clsx";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Download, PackageOpen, RotateCcw, Truck } from "lucide-react";
import { ApiError } from "@/lib/apiClient";
import type { OrderItem } from "@/lib/backend/orders";
import {
  OPEN_RETURN_STATUSES,
  cancelMyReturn,
  getOrderReturn,
  openOrderReturn,
  sendReturnTracking,
  type ReturnKind,
  type ReturnRequest,
  type ReturnStatusResponse,
} from "@/lib/backend/returns";

/**
 * "Trocar ou devolver" na página de um pedido ENTREGUE (`/pedido/ID#devolucao`).
 * Os prazos e quem paga o frete vêm da API (mesma regra da página /trocas),
 * então o cliente vê ANTES de pedir se a etiqueta é nossa ou se ele posta.
 */
const KIND_COPY: Record<ReturnKind, { title: string; hint: string }> = {
  arrependimento: { title: "Desisti da compra", hint: "Devolvemos tudo, inclusive o frete pago." },
  troca: { title: "Trocar tamanho ou cor", hint: "Peça sem uso, sem lavar e com etiqueta." },
  defeito: { title: "Veio com defeito", hint: "Costura, estampa, peça errada." },
};
const KINDS: ReturnKind[] = ["arrependimento", "troca", "defeito"];
const SIZES = ["PP", "P", "M", "G", "GG", "XG"];
const STEPS = ["solicitada", "aprovada", "postada", "recebida", "concluida"] as const;

const dateBR = (iso: string) => new Date(iso).toLocaleDateString("pt-BR");
const payerText = (payer: "loja" | "cliente") =>
  payer === "loja" ? "Frete de volta por nossa conta: a etiqueta aparece aqui." : "Frete por sua conta: você posta e informa o rastreio aqui.";

function errorText(err: unknown) {
  return err instanceof ApiError ? err.message : "Não deu pra enviar agora. Tenta de novo daqui a pouco.";
}

function Timeline({ ret }: { ret: ReturnRequest }) {
  if (ret.status === "recusada" || ret.status === "cancelada") return null;
  const at = STEPS.indexOf(ret.status as (typeof STEPS)[number]);
  return (
    <ol className="flex flex-wrap gap-1 text-[11px] font-bold uppercase" aria-label="Andamento">
      {STEPS.map((s, i) => (
        <li key={s} className={clsx("border-2 border-black px-2 py-0.5", i <= at ? "bg-black text-white" : "bg-white text-zinc-400")}>
          {["Pedido", "Aprovado", "Postado", "Recebido", "Concluído"][i]}
        </li>
      ))}
    </ol>
  );
}

function RequestCard({ ret, token, onChange }: { ret: ReturnRequest; token: string; onChange: (r: ReturnRequest) => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<{ request: ReturnRequest }>) => {
    setBusy(true);
    setError(null);
    try {
      onChange((await fn()).request);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 border-2 border-black bg-white p-4 text-sm" data-testid="return-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="font-sans uppercase">{ret.kindLabel}</strong>
        <span className={clsx("px-2 py-0.5 text-xs font-bold", ret.status === "recusada" ? "bg-brand-plasma text-white" : "bg-brand-gray")}>
          {ret.statusLabel}
        </span>
      </div>
      <Timeline ret={ret} />
      <ul className="text-xs text-zinc-600">
        {ret.items.map((i) => (
          <li key={i.orderItemId}>
            {i.title} · Tam. {i.size} · {i.quantity}×{i.newSize || i.newColor ? ` → ${[i.newSize, i.newColor].filter(Boolean).join(" / ")}` : ""}
          </li>
        ))}
      </ul>
      {OPEN_RETURN_STATUSES.includes(ret.status) && <p className="text-xs font-bold">{payerText(ret.shippingPayer)}</p>}
      {ret.adminNote && <p className="border-l-4 border-brand-plasma bg-brand-gray px-3 py-2">{ret.adminNote}</p>}

      {ret.returnLabelUrl && ["aprovada", "postada"].includes(ret.status) && (
        <a
          href={ret.returnLabelUrl}
          target="_blank"
          rel="noreferrer"
          className="flex w-fit items-center gap-2 border-2 border-black bg-brand-plasma px-3 py-2 font-bold text-white hover:bg-black"
        >
          <Download className="size-4" /> Baixar etiqueta de postagem
        </a>
      )}
      {ret.returnTrackingCode && (
        <a
          href={`https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(ret.returnTrackingCode)}`}
          target="_blank"
          rel="noreferrer"
          className="flex w-fit items-center gap-2 font-bold underline underline-offset-4"
        >
          <Truck className="size-4" /> Rastreio da volta: {ret.returnTrackingCode}
        </a>
      )}
      {ret.status === "aprovada" && (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => sendReturnTracking(token, ret.id, code));
          }}
        >
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Código de rastreio da postagem"
            className="min-w-0 flex-1 border-2 border-black px-3 py-2 uppercase"
            aria-label="Código de rastreio da postagem"
          />
          <button disabled={busy || code.trim().length < 5} className="border-2 border-black bg-black px-3 py-2 font-bold text-white disabled:opacity-40">
            Já postei
          </button>
        </form>
      )}
      {ret.status === "concluida" && ret.refundAmount != null && (
        <p>
          Reembolso: <strong>{ret.refundAmount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</strong> pelo mesmo meio do
          pagamento.
        </p>
      )}
      {ret.status === "solicitada" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(() => cancelMyReturn(token, ret.id))}
          className="w-fit text-xs underline underline-offset-4 hover:text-brand-plasma"
        >
          Cancelar este pedido de troca/devolução
        </button>
      )}
      {error && <p className="text-xs font-bold text-brand-plasma">{error}</p>}
      <p className="text-[11px] text-zinc-500">Aberto em {dateBR(ret.createdAt)}</p>
    </div>
  );
}

export function OrderReturnPanel({ orderId, items, token }: { orderId: string; items: OrderItem[]; token: string }) {
  const [data, setData] = useState<ReturnStatusResponse | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [kind, setKind] = useState<ReturnKind | null>(null);
  const [picked, setPicked] = useState<Record<number, { qty: number; newSize: string }>>({});
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    getOrderReturn(token, orderId)
      .then(setData)
      .catch(() => setData(null));
  }, [token, orderId]);
  useEffect(load, [load]);
  useEffect(() => {
    if (data && window.location.hash === "#devolucao") document.getElementById("devolucao")?.scrollIntoView({ behavior: "smooth" });
  }, [data]);

  if (!data || !data.eligibility.delivered) return null;
  const { kinds } = data.eligibility;
  const hasOpen = data.requests.some((r) => OPEN_RETURN_STATUSES.includes(r.status));
  const anyAvailable = KINDS.some((k) => kinds[k].available);
  const selectable = items.filter((i) => typeof i.id === "number");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!kind) return;
    setSending(true);
    setError(null);
    try {
      const chosen = Object.entries(picked).map(([id, v]) => ({
        orderItemId: Number(id),
        quantity: v.qty,
        ...(kind === "troca" ? { newSize: v.newSize } : {}),
      }));
      const { request } = await openOrderReturn(token, orderId, { kind, reason, items: chosen });
      setData((cur) => (cur ? { ...cur, requests: [request, ...cur.requests] } : cur));
      setFormOpen(false);
      setPicked({});
      setReason("");
      setKind(null);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSending(false);
    }
  };

  const ready =
    kind &&
    reason.trim().length >= 5 &&
    Object.keys(picked).length > 0 &&
    (kind !== "troca" || Object.values(picked).every((p) => p.newSize));

  return (
    <section id="devolucao" className="flex scroll-mt-32 flex-col gap-4 border-2 border-black bg-brand-gray p-5" data-testid="order-return">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-sans uppercase ~text-base/lg">
          <RotateCcw className="size-5" /> Troca e devolução
        </h2>
        {!hasOpen && anyAvailable && !formOpen && (
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="border-2 border-black bg-black px-4 py-2 text-sm font-bold text-white shadow-[3px_3px_0_#DD3726] hover:bg-brand-plasma"
          >
            Trocar ou devolver
          </button>
        )}
      </div>

      {data.requests.map((r) => (
        <RequestCard
          key={r.id}
          ret={r}
          token={token}
          onChange={(nr) => setData((cur) => (cur ? { ...cur, requests: cur.requests.map((x) => (x.id === nr.id ? nr : x)) } : cur))}
        />
      ))}

      {!hasOpen && !anyAvailable && data.requests.length === 0 && (
        <p className="text-sm">
          Os prazos de troca e devolução deste pedido já passaram. Achou um problema na peça? Fala com a gente pelo{" "}
          <Link href="/contato" className="font-bold underline">
            contato
          </Link>
          .
        </p>
      )}

      {formOpen && (
        <form onSubmit={submit} className="flex flex-col gap-4 text-sm" data-testid="return-form">
          <fieldset className="grid gap-2 sm:grid-cols-3">
            <legend className="mb-2 font-bold">O que aconteceu?</legend>
            {KINDS.map((k) => {
              const rule = kinds[k];
              return (
                <label
                  key={k}
                  className={clsx(
                    "flex cursor-pointer flex-col gap-1 border-2 border-black bg-white p-3",
                    kind === k && "shadow-[4px_4px_0_#DD3726]",
                    !rule.available && "cursor-not-allowed opacity-40",
                  )}
                >
                  <span className="flex items-center gap-2 font-bold">
                    <input type="radio" name="kind" value={k} disabled={!rule.available} checked={kind === k} onChange={() => setKind(k)} />
                    {KIND_COPY[k].title}
                  </span>
                  <span className="text-xs text-zinc-600">{KIND_COPY[k].hint}</span>
                  <span className="text-xs">
                    {rule.available ? `Até ${dateBR(rule.until)}` : "Prazo encerrado"} ·{" "}
                    <strong className={rule.shippingPayer === "loja" ? "text-brand-plasma" : ""}>
                      frete {rule.shippingPayer === "loja" ? "por nossa conta" : "por sua conta"}
                    </strong>
                  </span>
                </label>
              );
            })}
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-bold">Quais peças?</legend>
            {selectable.map((item) => {
              const id = item.id as number;
              const sel = picked[id];
              return (
                <div key={id} className="flex flex-wrap items-center gap-3 border-2 border-black bg-white p-3">
                  <label className="flex min-w-0 flex-1 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={!!sel}
                      onChange={(e) =>
                        setPicked((cur) => {
                          const next = { ...cur };
                          if (e.target.checked) next[id] = { qty: 1, newSize: "" };
                          else delete next[id];
                          return next;
                        })
                      }
                    />
                    <span>
                      <strong>{item.title}</strong>
                      <span className="block text-xs text-zinc-500">
                        {item.color} · Tam. {item.size}
                      </span>
                    </span>
                  </label>
                  {sel && item.quantity > 1 && (
                    <select
                      aria-label="Quantidade"
                      value={sel.qty}
                      onChange={(e) => setPicked((cur) => ({ ...cur, [id]: { ...sel, qty: Number(e.target.value) } }))}
                      className="border-2 border-black px-2 py-1"
                    >
                      {Array.from({ length: item.quantity }, (_, n) => n + 1).map((n) => (
                        <option key={n} value={n}>
                          {n}×
                        </option>
                      ))}
                    </select>
                  )}
                  {sel && kind === "troca" && (
                    <select
                      aria-label="Tamanho novo"
                      value={sel.newSize}
                      onChange={(e) => setPicked((cur) => ({ ...cur, [id]: { ...sel, newSize: e.target.value } }))}
                      className="border-2 border-black px-2 py-1"
                    >
                      <option value="">Tamanho novo</option>
                      {SIZES.filter((s) => s !== item.size).map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              );
            })}
          </fieldset>

          <label className="flex flex-col gap-1">
            <span className="font-bold">Conta pra gente</span>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder={kind === "defeito" ? "O que aconteceu com a peça? Vamos pedir fotos por e-mail se precisar." : "Em poucas palavras"}
              className="border-2 border-black bg-white px-3 py-2"
            />
          </label>

          {kind && <p className="flex items-center gap-2 font-bold"><PackageOpen className="size-4" /> {payerText(kinds[kind].shippingPayer)}</p>}
          {error && <p className="font-bold text-brand-plasma">{error}</p>}
          <div className="flex flex-wrap gap-3">
            <button
              disabled={!ready || sending}
              className="border-2 border-black bg-brand-plasma px-4 py-2 font-bold text-white hover:bg-black disabled:opacity-40"
            >
              {sending ? "Enviando..." : "Enviar pedido"}
            </button>
            <button type="button" onClick={() => setFormOpen(false)} className="underline underline-offset-4">
              Voltar
            </button>
          </div>
          <p className="text-xs text-zinc-600">
            Regras completas em{" "}
            <Link href="/trocas" className="font-bold underline">
              Trocas e Devoluções
            </Link>
            .
          </p>
        </form>
      )}
    </section>
  );
}
