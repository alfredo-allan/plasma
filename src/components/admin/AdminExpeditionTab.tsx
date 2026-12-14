"use client";

import clsx from "clsx";
import { useState } from "react";
import { Check, ExternalLink, MapPin, PackageCheck, PackageOpen, RefreshCw, ShieldCheck, Tag, Truck, XCircle } from "lucide-react";
import {
  addItemAuthNote,
  buyOrderShippingLabel,
  cancelOrderShippingLabel,
  refreshOrderTracking,
  getExpedition,
  setFulfillmentStep,
  updateOrderStatus,
  type AdminOrder,
  type AdminOrderItem,
  type FulfillmentStage,
} from "@/lib/backend/adminOrders";
import { SERIAL_OK, maskSerial, normalizeSerial } from "@/lib/backend/authNotes";
import { useAuthNoteTypeOptions, type AuthNoteTypeOptionsState } from "@/lib/hooks/useAuthNoteTypeOptions";
import { AdminButton, Empty, LoadError, Loading, Panel, PanelTitle, inputClass } from "./ui";
import { PostingPointNote } from "./PostingPointNote";
import { useAdminData } from "./useAdminData";
import { useAdminTask } from "./AdminTask";

/**
 * Aba "Expedição" - só pedidos PAGOS (o Mercado Pago aprovou e a loja
 * recebeu o e-mail "pedido pago"). Cada pedido anda em 4 passos:
 *   1. Separar as peças (cor/tamanho certos)
 *   2. Notas - uma cédula de autenticidade por peça (digita a série e pronto)
 *   3. Embalar (só libera com todas as notas)
 *   4. Enviar - etiqueta/rastreio -> "a caminho" (o cliente recebe e-mail)
 * Pendente e recusado não entram aqui.
 */

const STEPS: { stage: FulfillmentStage; label: string }[] = [
  { stage: "separar", label: "Separar" },
  { stage: "notas", label: "Notas" },
  { stage: "embalar", label: "Embalar" },
  { stage: "enviar", label: "Enviar" },
];
const ORDER_OF = STEPS.map((s) => s.stage);

function since(iso: string | null | undefined) {
  if (!iso) return "";
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 60) return `pago há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `pago há ${h}h`;
  return `pago há ${Math.round(h / 24)} dias`;
}

export function AdminExpeditionTab({ onChanged }: { onChanged?: () => void }) {
  const { data, error, reload, token } = useAdminData(getExpedition);
  const noteTypeCatalog = useAuthNoteTypeOptions(token);
  const refresh = () => {
    reload();
    onChanged?.();
  };

  if (error) return <LoadError error={error} feature="A expedição" />;
  if (!data || !token) return <Loading />;

  const c = data.counts;
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STEPS.map((s, i) => (
          <div key={s.stage} className="border-2 border-black bg-white p-3">
            <p className="text-xs uppercase tracking-widest text-zinc-500">
              {i + 1}. {s.label}
            </p>
            <p className="text-3xl font-bold">{c[s.stage] ?? 0}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-zinc-500">
        Aguardando pagamento: {c.aguardando_pagamento ?? 0} (não entram na fila) · A caminho: {c.enviado ?? 0}
      </p>

      {data.items.length === 0 ? (
        <Panel>
          <Empty>Nenhum pedido pago esperando expedição. Quando o Mercado Pago aprovar um pagamento, ele aparece aqui e chega um e-mail pra loja.</Empty>
        </Panel>
      ) : (
        data.items.map((order) => <ExpeditionCard key={order.id} order={order} token={token} noteTypeCatalog={noteTypeCatalog} onChanged={refresh} />)
      )}
    </div>
  );
}

function ExpeditionCard({
  order,
  token,
  noteTypeCatalog,
  onChanged,
}: {
  order: AdminOrder;
  token: string;
  noteTypeCatalog: AuthNoteTypeOptionsState;
  onChanged: () => void;
}) {
  const task = useAdminTask();
  const f = order.fulfillment!;
  const stageIdx = ORDER_OF.indexOf(f.stage);
  const a = order.shippingAddress;
  const [tracking, setTracking] = useState(order.trackingCode ?? "");

  async function act(title: string, fn: () => Promise<unknown>, success: string) {
    const ok = await task.run(
      title,
      async (t) => {
        t.plan(1);
        t.step(title);
        await fn();
        return true;
      },
      { success },
    );
    if (ok) onChanged();
  }

  return (
    <div data-order={order.id}>
    <Panel>
      <PanelTitle
        action={
          <span className="text-xs text-zinc-500">
            {since(f.paidAt)} · {order.shippingCarrier || (order.shippingMethod === "combinar_com_vendedor" ? "combinar com o vendedor" : "")}
          </span>
        }
      >
        {order.id} · {order.customerName || order.customerEmail}
      </PanelTitle>

      {/* passos */}
      <ol className="grid grid-cols-4 border-b-2 border-black text-center text-xs font-bold uppercase">
        {STEPS.map((s, i) => (
          <li
            key={s.stage}
            className={clsx(
              "flex items-center justify-center gap-1 border-r-2 border-black py-2 last:border-r-0",
              i < stageIdx && "bg-emerald-100 text-emerald-900",
              i === stageIdx && "bg-brand-plasma text-white",
              i > stageIdx && "bg-white text-zinc-400",
            )}
          >
            {i < stageIdx ? <Check className="size-3.5" /> : `${i + 1}.`} {s.label}
            {s.stage === "notas" && ` ${f.notesLinked}/${f.units}`}
          </li>
        ))}
      </ol>

      <div className="grid gap-5 p-5 lg:grid-cols-[1.5fr,1fr]">
        <div className="flex flex-col gap-4">
          {order.items.map((item) => (
            <ItemRow key={item.id} order={order} item={item} token={token} noteTypeCatalog={noteTypeCatalog} onChanged={onChanged} />
          ))}
        </div>

        <div className="flex flex-col gap-4">
          {a && (
            <div className="border-2 border-dashed border-black/30 p-3 text-sm">
              <p className="mb-1 flex items-center gap-1 font-bold">
                <MapPin className="size-4" /> {a.recipientName}
              </p>
              <p>
                {a.street}, {a.number}
                {a.complement ? ` (${a.complement})` : ""} - {a.neighborhood}
              </p>
              <p>
                {a.city}/{a.state} · CEP {a.cep}
              </p>
            </div>
          )}

          {/* 1. separar */}
          <AdminButton
            tone={f.separatedAt ? "light" : "red"}
            disabled={task.busy}
            onClick={() =>
              act(
                f.separatedAt ? "Desfazendo a separação" : "Marcando como separado",
                () => setFulfillmentStep(token, order.id, "separado", !f.separatedAt),
                f.separatedAt ? "Separação desfeita." : "Peças separadas. Agora as notas.",
              )
            }
          >
            <PackageOpen className="size-4" /> {f.separatedAt ? "Separado ✓ (desfazer)" : "1. Peças separadas"}
          </AdminButton>

          {/* 3. embalar */}
          <AdminButton
            tone={f.packedAt ? "light" : "red"}
            disabled={task.busy || !f.separatedAt || f.notesLinked < f.units}
            title={f.notesLinked < f.units ? "Vincule uma nota por peça antes de embalar" : undefined}
            onClick={() =>
              act(
                f.packedAt ? "Reabrindo a embalagem" : "Marcando como embalado",
                () => setFulfillmentStep(token, order.id, "embalado", !f.packedAt),
                f.packedAt ? "Embalagem reaberta." : "Embalado com as notas. Falta só enviar.",
              )
            }
          >
            <PackageCheck className="size-4" />{" "}
            {f.packedAt ? "Embalado ✓ (reabrir)" : f.notesLinked < f.units ? `3. Embalar (faltam ${f.units - f.notesLinked} nota(s))` : "3. Embalado com as notas"}
          </AdminButton>

          {/* 4. enviar */}
          {f.stage === "enviar" && (
            <div className="flex flex-col gap-2 border-2 border-black bg-brand-pink/30 p-3">
              <p className="text-sm font-bold">4. Enviar</p>
              {order.shippingMethod === "melhor_envio" && <PostingPointNote token={token} orderId={order.id} />}
              {order.shippingMethod === "melhor_envio" &&
                (order.melhorEnvioLabelUrl ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <a href={order.melhorEnvioLabelUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm underline">
                      <Tag className="size-4" /> Abrir etiqueta <ExternalLink className="size-3.5" />
                    </a>
                    <button
                      type="button"
                      disabled={task.busy}
                      className="inline-flex items-center gap-1.5 text-sm underline disabled:opacity-50"
                      onClick={() =>
                        act(
                          "Buscando o rastreio no Melhor Envio",
                          async () => {
                            const { trackingCode } = await refreshOrderTracking(token, order.id);
                            setTracking(trackingCode);
                          },
                          "Rastreio atualizado.",
                        )
                      }
                    >
                      <RefreshCw className="size-3.5" /> Atualizar rastreio
                    </button>
                    <button
                      type="button"
                      disabled={task.busy}
                      className="inline-flex items-center gap-1.5 text-sm text-brand-plasma underline disabled:opacity-50"
                      onClick={() => {
                        if (!window.confirm("Cancelar a etiqueta no Melhor Envio? O valor volta para o saldo em até 12 h. Não dá para cancelar depois de postada.")) return;
                        void act(
                          "Cancelando a etiqueta",
                          async () => {
                            await cancelOrderShippingLabel(token, order.id);
                            setTracking("");
                          },
                          "Etiqueta cancelada - o saldo volta em até 12 h.",
                        );
                      }}
                    >
                      <XCircle className="size-3.5" /> Cancelar etiqueta
                    </button>
                  </div>
                ) : (
                  <AdminButton
                    tone="light"
                    disabled={task.busy}
                    onClick={() =>
                      act(
                        "Comprando etiqueta na Melhor Envio",
                        async () => {
                          const { labelUrl } = await buyOrderShippingLabel(token, order.id);
                          window.open(labelUrl, "_blank", "noopener");
                        },
                        "Etiqueta comprada - abrindo em outra aba.",
                      )
                    }
                  >
                    <Tag className="size-4" /> Comprar etiqueta
                  </AdminButton>
                ))}
              <input
                className={clsx(inputClass, "h-10 py-1 text-sm")}
                placeholder="Código de rastreio"
                value={tracking}
                onChange={(e) => setTracking(e.target.value.toUpperCase())}
              />
              <AdminButton
                disabled={task.busy}
                onClick={() =>
                  act(
                    "Marcando como enviado",
                    () => updateOrderStatus(token, order.id, "a caminho", tracking.trim() || null),
                    "Pedido a caminho - o cliente recebeu o e-mail com o link de acompanhamento.",
                  )
                }
              >
                <Truck className="size-4" /> Marcar como enviado
              </AdminButton>
            </div>
          )}
        </div>
      </div>
    </Panel>
    </div>
  );
}

function ItemRow({
  order,
  item,
  token,
  noteTypeCatalog,
  onChanged,
}: {
  order: AdminOrder;
  item: AdminOrderItem;
  token: string;
  noteTypeCatalog: AuthNoteTypeOptionsState;
  onChanged: () => void;
}) {
  const linked = (order.authNotes ?? []).filter((n) => n.item?.id === item.id);
  const missing = Math.max(0, item.quantity - linked.length);
  return (
    <div className="flex flex-col gap-2 border-b border-black/10 pb-4 last:border-b-0">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- miniatura no painel */}
        {item.imageUrl && <img src={item.imageUrl} alt="" className="size-14 shrink-0 bg-brand-gray object-contain" />}
        <div className="text-sm">
          <p className="font-bold">{item.title}</p>
          <p className="text-base">
            {[item.color, item.size && `Tam. ${item.size}`].filter(Boolean).join(" · ")} · <strong>{item.quantity}x</strong>
          </p>
        </div>
      </div>
      {linked.map((n) => (
        <p key={n.id} className="flex items-center gap-2 text-sm">
          <ShieldCheck className="size-4 text-emerald-700" />
          <span className="font-mono font-bold tracking-widest">{n.serial}</span>
          <span className="text-zinc-500">{n.valueLabel}</span>
        </p>
      ))}
      {missing > 0 && order.fulfillment?.separatedAt && <UnitNoteInput order={order} item={item} token={token} noteTypeCatalog={noteTypeCatalog} onChanged={onChanged} remaining={missing} />}
      {missing > 0 && !order.fulfillment?.separatedAt && <p className="text-xs text-zinc-500">Separe as peças pra vincular {missing} nota(s).</p>}
    </div>
  );
}

function UnitNoteInput({
  order,
  item,
  token,
  noteTypeCatalog,
  onChanged,
  remaining,
}: {
  order: AdminOrder;
  item: AdminOrderItem;
  token: string;
  noteTypeCatalog: AuthNoteTypeOptionsState;
  onChanged: () => void;
  remaining: number;
}) {
  const task = useAdminTask();
  const [serial, setSerial] = useState("");
  const [preset, setPreset] = useState("");
  const ok = SERIAL_OK.test(normalizeSerial(serial));
  const p = noteTypeCatalog.options.find((type) => type.key === preset) ?? null;

  async function submit() {
    const done = await task.run(
      `Nota ${maskSerial(serial)} → ${item.title}`,
      async (t) => {
        t.plan(1);
        t.step("Vinculando a nota à peça");
        return addItemAuthNote(token, order.id, item.id, {
          serial,
          ...(p ? { denomination: p.denomination, currency: p.currency, portrait: p.portrait ?? null, stamp: p.stamp ?? null } : {}),
        });
      },
      { success: "Nota vinculada à peça." },
    );
    if (done) {
      setSerial("");
      onChanged();
    }
  }

  return (
    <div className="flex flex-wrap items-end gap-2 border-2 border-black bg-[#f3ede2] p-2">
      <label className="flex flex-col gap-1 text-xs font-bold">
        Série da cédula ({remaining} falta{remaining > 1 ? "m" : ""})
        <input
          className={clsx(inputClass, "h-10 w-52 py-1 font-mono tracking-widest")}
          value={maskSerial(serial)}
          onChange={(e) => setSerial(e.target.value)}
          placeholder="A 4169014085 A"
          autoCapitalize="characters"
          aria-label={`Série da nota para ${item.title}`}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs font-bold">
        Cédula
        <select className={clsx(inputClass, "h-10 py-1 text-sm")} value={preset} onChange={(e) => setPreset(e.target.value)}>
          <option value="">Já cadastrada no estoque</option>
          {noteTypeCatalog.options.map((type) => (
            <option key={type.key} value={type.key}>
              {type.label}{type.short ? ` · ${type.short}` : ""}
            </option>
          ))}
        </select>
      </label>
      {p?.description && <p className="w-full text-xs text-zinc-600">{p.description}</p>}
      {Boolean(noteTypeCatalog.error) && (
        <p className="w-full text-xs text-brand-plasma" role="alert">
          Não foi possível carregar o catálogo da API; os tipos locais continuam disponíveis.
          {noteTypeCatalog.error instanceof Error ? ` ${noteTypeCatalog.error.message}` : ""}
        </p>
      )}
      {noteTypeCatalog.unsupportedCount > 0 && (
        <p className="w-full text-xs text-brand-plasma" role="alert">
          {noteTypeCatalog.unsupportedCount} tipo(s) do catálogo não podem ser salvos por esta API e foram omitidos.
        </p>
      )}
      <AdminButton tone="red" disabled={!ok || task.busy} onClick={submit} className="h-10">
        <ShieldCheck className="size-4" /> Vincular
      </AdminButton>
    </div>
  );
}
