"use client";

import clsx from "clsx";
import { useMemo, useRef, useState } from "react";
import { Ban, Camera, Link2, ShieldCheck, Trash2, Unlink } from "lucide-react";
import { resolveMediaUrl } from "@/lib/apiClient";
import {
  CURRENCY_LABEL,
  SERIAL_OK,
  createAuthNote,
  deleteAuthNote,
  linkAuthNote,
  listAuthNotes,
  maskSerial,
  normalizeSerial,
  unlinkAuthNote,
  updateAuthNote,
  uploadAuthNotePhoto,
  type AdminAuthNote,
  type AuthNoteStatus,
  type NoteCurrency,
} from "@/lib/backend/authNotes";
import { useAuthNoteTypeOptions, type AuthNoteTypeOption } from "@/lib/hooks/useAuthNoteTypeOptions";
import { getAdminOrders, type AdminOrder } from "@/lib/backend/adminOrders";
import { AdminButton, Empty, LoadError, Loading, Panel, PanelTitle, inputClass } from "./ui";
import { useAdminData } from "./useAdminData";
import { useAdminTask } from "./AdminTask";

/**
 * Aba "Notas" - notas de autenticidade. Cada peça vendida vai com uma
 * cédula antiga brasileira; aqui a loja:
 *  1. cadastra a cédula (série no padrão LETRA + 10 DÍGITOS + LETRA, valor,
 *     moeda, quem está na nota, carimbo) e, se quiser, a foto dela;
 *  2. VINCULA a nota ao item do pedido (a camiseta que ela acompanha);
 *  3. acompanha quantas vezes o cliente conferiu.
 * O cliente confere em /conta/autenticidade digitando a série.
 */


const STATUS_LABEL: Record<AuthNoteStatus, string> = { disponivel: "Disponível", vinculada: "Vinculada", anulada: "Anulada" };
const STATUS_STYLE: Record<AuthNoteStatus, string> = {
  disponivel: "bg-emerald-100 text-emerald-900",
  vinculada: "bg-black text-white",
  anulada: "bg-zinc-200 text-zinc-600 line-through",
};

async function loadAll(token: string) {
  const [notes, orders] = await Promise.all([listAuthNotes(token), getAdminOrders(token)]);
  return { ...notes, orders: orders.filter((o) => o.status !== "cancelado") };
}

export function AdminAuthNotesTab() {
  const { data, error, reload, token } = useAdminData(loadAll);
  const { options: noteTypeOptions, error: typeCatalogError, unsupportedCount } = useAuthNoteTypeOptions(token);
  const task = useAdminTask();
  const [filter, setFilter] = useState<AuthNoteStatus | "todas">("todas");
  const [search, setSearch] = useState("");
  const [linking, setLinking] = useState<number | null>(null);

  // ---- formulário
  const [serial, setSerial] = useState("");
  const [denomination, setDenomination] = useState("");
  const [currency, setCurrency] = useState<NoteCurrency>("cruzeiro");
  const [portrait, setPortrait] = useState("");
  const [stamp, setStamp] = useState("");
  const [note, setNote] = useState("");
  const [freeFormat, setFreeFormat] = useState(false);
  const [selectedTypeKey, setSelectedTypeKey] = useState("");
  const serialOk = freeFormat ? normalizeSerial(serial).length >= 6 : SERIAL_OK.test(normalizeSerial(serial));
  const selectedType = noteTypeOptions.find((type) => type.key === selectedTypeKey);

  const items = useMemo(() => {
    if (!data) return [];
    const q = normalizeSerial(search);
    return data.items.filter(
      (n) => (filter === "todas" || n.status === filter) && (!q || normalizeSerial(n.serial).includes(q) || (n.orderId ?? "").includes(q)),
    );
  }, [data, filter, search]);

  if (error) return <LoadError error={error} feature="As notas de autenticidade" />;
  if (!data || !token) return <Loading />;

  function applyPreset(p: AuthNoteTypeOption) {
    setDenomination(String(p.denomination));
    setCurrency(p.currency);
    setPortrait(p.portrait ?? "");
    setStamp(p.stamp ?? "");
    setSelectedTypeKey(p.key);
  }

  async function create() {
    const done = await task.run(
      `Cadastrando a nota ${maskSerial(serial)}`,
      async (t) => {
        t.plan(1);
        t.step("Salvando a nota");
        await createAuthNote(token!, {
          serial,
          denomination: Number(denomination.replace(/\D/g, "")),
          currency,
          portrait: portrait || null,
          stamp: stamp || null,
          note: note || null,
          freeFormat,
        });
        return true;
      },
      { success: "Nota cadastrada. Agora é só vincular a uma peça vendida." },
    );
    if (done) {
      setSerial("");
      setNote("");
      reload();
    }
  }

  async function act(title: string, fn: () => Promise<unknown>, success: string) {
    const done = await task.run(
      title,
      async (t) => {
        t.plan(1);
        t.step(title);
        await fn();
        return true;
      },
      { success },
    );
    if (done) reload();
  }

  return (
    <div className="flex flex-col gap-6">
      <Panel>
        <PanelTitle>
          <span className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-brand-plasma" /> Cadastrar nota de autenticidade
          </span>
        </PanelTitle>
        <div className="flex flex-col gap-4 p-5">
          <p className="text-xs text-zinc-500">
            Cada peça vai com uma cédula antiga. Digite a série exatamente como impressa na nota - padrão <strong>LETRA + 10 DÍGITOS + LETRA</strong>{" "}
            (ex.: A 4169014085 A). O cliente confere digitando essa série em <strong>Minha conta › Autenticidade</strong>.
          </p>
          <div className="flex flex-wrap gap-2" aria-label="Modelos de cédula">
            {noteTypeOptions.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => applyPreset(p)}
                className="border-2 border-black bg-white px-2.5 py-1 text-xs font-bold hover:bg-brand-pink/60"
                title={p.description || p.portrait || p.label}
              >
                {p.label}{p.short ? ` · ${p.short}` : ""}
              </button>
            ))}
          </div>
          {selectedType?.description && <p className="text-xs text-zinc-600">{selectedType.description}</p>}
          {Boolean(typeCatalogError) && (
            <p className="text-xs text-brand-plasma" role="alert">
              Não foi possível carregar o catálogo da API; os tipos locais continuam disponíveis.
              {typeCatalogError instanceof Error ? ` ${typeCatalogError.message}` : ""}
            </p>
          )}
          {unsupportedCount > 0 && (
            <p className="text-xs text-brand-plasma" role="alert">
              {unsupportedCount} tipo(s) do catálogo não podem ser salvos por esta API e foram omitidos.
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex flex-col gap-1 text-sm font-bold lg:col-span-2">
              Número de série
              <input
                className={clsx(inputClass, "font-mono text-lg tracking-widest", serial && !serialOk && "border-brand-plasma")}
                value={freeFormat ? serial.toUpperCase() : maskSerial(serial)}
                onChange={(e) => setSerial(e.target.value)}
                placeholder="A 4169014085 A"
                autoCapitalize="characters"
                aria-invalid={!!serial && !serialOk}
              />
              <span className={clsx("text-xs font-normal", serialOk ? "text-emerald-700" : "text-zinc-500")}>
                {serialOk ? "✓ Série no padrão" : "Letra + 10 dígitos + letra"}
              </span>
            </label>
            <label className="flex flex-col gap-1 text-sm font-bold">
              Valor de face
              <input className={inputClass} value={denomination} onChange={(e) => { setSelectedTypeKey(""); setDenomination(e.target.value.replace(/\D/g, "")); }} inputMode="numeric" placeholder="50000" />
            </label>
            <label className="flex flex-col gap-1 text-sm font-bold">
              Moeda
              <select className={inputClass} value={currency} onChange={(e) => { setSelectedTypeKey(""); setCurrency(e.target.value as NoteCurrency); }}>
                {Object.entries(CURRENCY_LABEL).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-bold lg:col-span-2">
              Quem está na nota (opcional)
              <input className={inputClass} value={portrait} onChange={(e) => setPortrait(e.target.value)} maxLength={80} placeholder="Machado de Assis" />
            </label>
            <label className="flex flex-col gap-1 text-sm font-bold">
              Carimbo (opcional)
              <input className={inputClass} value={stamp} onChange={(e) => setStamp(e.target.value)} maxLength={60} placeholder="1 Cruzado Novo" />
            </label>
            <label className="flex flex-col gap-1 text-sm font-bold">
              Observação interna
              <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="manchinha verde" />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={freeFormat} onChange={(e) => setFreeFormat(e.target.checked)} className="size-4 accent-brand-plasma" />
            Formato livre (cédula mais antiga, com série fora do padrão)
          </label>
          <AdminButton onClick={create} disabled={!serialOk || !denomination}>
            Cadastrar nota
          </AdminButton>
        </div>
      </Panel>

      <Panel>
        <PanelTitle
          action={
            <input className={clsx(inputClass, "h-9 w-48 py-1 text-sm")} placeholder="Buscar série ou pedido" value={search} onChange={(e) => setSearch(e.target.value)} />
          }
        >
          Notas cadastradas
        </PanelTitle>
        <div className="flex flex-wrap gap-2 border-b border-black/10 px-5 py-3">
          {(["todas", "disponivel", "vinculada", "anulada"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={clsx("border-2 border-black px-3 py-1 text-xs font-bold", filter === s ? "bg-black text-white" : "bg-white")}
            >
              {s === "todas" ? `Todas (${data.items.length})` : `${STATUS_LABEL[s]} (${data.counts[s] ?? 0})`}
            </button>
          ))}
        </div>
        {items.length === 0 ? (
          <Empty>Nenhuma nota aqui ainda.</Empty>
        ) : (
          <ul>
            {items.map((n) => (
              <NoteRow
                key={n.id}
                note={n}
                orders={data.orders}
                linking={linking === n.id}
                onLinkToggle={() => setLinking(linking === n.id ? null : n.id)}
                onPhoto={(file) =>
                  task
                    .run(`Enviando foto da nota ${n.serial}`, async (t) => {
                      t.plan(1);
                      t.step("Enviando foto");
                      await uploadAuthNotePhoto(token, n.id, file, t.progress);
                      return true;
                    }, { success: "Foto da nota salva." })
                    .then((ok) => ok && reload())
                }
                onLink={(itemId) => {
                  setLinking(null);
                  act("Vinculando a nota à peça", () => linkAuthNote(token, n.id, itemId), "Nota vinculada: o cliente já vê no pedido dele.");
                }}
                onUnlink={() => act("Desvinculando a nota", () => unlinkAuthNote(token, n.id), "Nota desvinculada e de volta ao estoque.")}
                onVoid={() =>
                  window.confirm(`Anular a nota ${n.serial}? Ela deixa de valer na consulta de autenticidade.`) &&
                  act("Anulando a nota", () => (n.status === "vinculada" ? unlinkAuthNote(token, n.id, true) : updateAuthNote(token, n.id, { status: "anulada" })), "Nota anulada.")
                }
                onDelete={() =>
                  window.confirm(`Apagar a nota ${n.serial}? (só pra cadastro errado)`) && act("Apagando a nota", () => deleteAuthNote(token, n.id), "Nota apagada.")
                }
              />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function NoteRow({
  note: n,
  orders,
  linking,
  onLinkToggle,
  onPhoto,
  onLink,
  onUnlink,
  onVoid,
  onDelete,
}: {
  note: AdminAuthNote;
  orders: AdminOrder[];
  linking: boolean;
  onLinkToggle: () => void;
  onPhoto: (file: File) => void;
  onLink: (orderItemId: number) => void;
  onUnlink: () => void;
  onVoid: () => void;
  onDelete: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [orderId, setOrderId] = useState("");
  const [itemId, setItemId] = useState("");
  const order = orders.find((o) => o.id === orderId);

  return (
    <li className="flex flex-col gap-3 border-b border-black/10 px-5 py-4 last:border-b-0">
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="relative flex h-14 w-28 shrink-0 items-center justify-center overflow-hidden border-2 border-dashed border-black/30 bg-zinc-50"
          title="Foto da nota"
          aria-label={`Foto da nota ${n.serial}`}
        >
          {n.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- miniatura no painel
            <img src={resolveMediaUrl(n.photoUrl) ?? n.photoUrl} alt="" className="size-full object-cover" />
          ) : (
            <Camera className="size-5 text-zinc-400" />
          )}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onPhoto(f);
            e.target.value = "";
          }}
        />
        <div className="min-w-0 flex-1">
          <p className="font-mono text-lg font-bold tracking-widest">{n.serial}</p>
          <p className="text-sm text-zinc-600">
            {n.valueLabel}
            {n.portrait && ` · ${n.portrait}`}
            {n.stamp && ` · carimbo "${n.stamp}"`}
          </p>
          {n.note && <p className="text-xs text-zinc-500">Obs.: {n.note}</p>}
          {n.status === "vinculada" && n.item && (
            <p className="mt-1 text-xs">
              Pedido <strong>{n.orderId}</strong> · {n.item.title} ({[n.item.color, n.item.size].filter(Boolean).join(" · ")}) · {n.customerEmail}
              {" · "}conferida {n.verifyCount}x
            </p>
          )}
        </div>
        <span className={clsx("px-2 py-0.5 text-xs font-bold uppercase", STATUS_STYLE[n.status])}>{STATUS_LABEL[n.status]}</span>
        <div className="flex flex-wrap gap-2">
          {n.status === "disponivel" && (
            <button type="button" onClick={onLinkToggle} className="flex h-9 items-center gap-1 border-2 border-black bg-brand-plasma px-2 text-xs font-bold text-white">
              <Link2 className="size-4" /> Vincular a uma peça
            </button>
          )}
          {n.status === "vinculada" && (
            <button type="button" onClick={onUnlink} className="flex h-9 items-center gap-1 border-2 border-black bg-white px-2 text-xs font-bold">
              <Unlink className="size-4" /> Desvincular
            </button>
          )}
          {n.status !== "anulada" && (
            <button type="button" onClick={onVoid} className="flex h-9 items-center gap-1 border-2 border-black bg-white px-2 text-xs font-bold" aria-label={`Anular ${n.serial}`}>
              <Ban className="size-4" />
            </button>
          )}
          {n.status === "disponivel" && !n.linkedAt && (
            <button type="button" onClick={onDelete} className="flex h-9 items-center gap-1 border-2 border-black bg-white px-2 text-xs font-bold" aria-label={`Apagar ${n.serial}`}>
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
      </div>

      {linking && (
        <div className="flex flex-wrap items-end gap-3 border-2 border-black bg-brand-pink/30 p-3">
          <label className="flex flex-col gap-1 text-xs font-bold">
            Pedido
            <select className={clsx(inputClass, "h-10 py-1 text-sm")} value={orderId} onChange={(e) => { setOrderId(e.target.value); setItemId(""); }}>
              <option value="">Escolha o pedido…</option>
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.id} · {o.customerName || o.customerEmail} · {new Date(o.placedAt).toLocaleDateString("pt-BR")}
                </option>
              ))}
            </select>
          </label>
          {order && (
            <label className="flex flex-col gap-1 text-xs font-bold">
              Peça
              <select className={clsx(inputClass, "h-10 py-1 text-sm")} value={itemId} onChange={(e) => setItemId(e.target.value)}>
                <option value="">Escolha a peça…</option>
                {order.items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.title} · {it.quantity}x
                  </option>
                ))}
              </select>
            </label>
          )}
          <AdminButton onClick={() => itemId && onLink(Number(itemId))} disabled={!itemId}>
            Confirmar vínculo
          </AdminButton>
        </div>
      )}
    </li>
  );
}
