"use client";

import Image from "next/image";
import clsx from "clsx";
import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Eye, EyeOff, Link2, Mail, MessageCircle, Star, Trash2 } from "lucide-react";
import { ApiError } from "@/lib/apiClient";
import { getAdminOrders, type AdminOrder, type AdminOrderItem } from "@/lib/backend/adminOrders";
import {
  createReviewInvite,
  deleteReview,
  getAdminReviews,
  getReviewInvites,
  listInviteProducts,
  setReviewHidden,
  type AdminReview,
  type AdminReviewInvite,
  type ReviewInviteStatus,
} from "@/lib/backend/adminReviews";
import { formatDate } from "@/components/store/orderLabels";
import { AdminButton, Empty, LoadError, Loading, Panel, PanelTitle, inputClass } from "./ui";
import { useAdminData } from "./useAdminData";

/**
 * Aba "Avaliações" (portada do Scathon, com a cara da Plasma):
 * 1. Gerar link de avaliação SEM LOGIN - "por pedido" (cliente do site) ou
 *    "por produto" (cliente sem cadastro: quem recebe digita o nome) - e
 *    mandar por e-mail (template da Plasma), WhatsApp ou copiar.
 * 2. Convites já gerados (pendente/usado/expirado).
 * 3. Moderar avaliações: ocultar (reversível) ou apagar (definitivo).
 */

const STATUS_LABEL: Record<ReviewInviteStatus, string> = { pending: "Pendente", used: "Usado", expired: "Expirado" };
const STATUS_STYLE: Record<ReviewInviteStatus, string> = {
  pending: "border-black",
  used: "border-black bg-black text-white",
  expired: "border-brand-plasma text-brand-plasma",
};

const norm = (s: string | null | undefined) =>
  (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function Stars({ rating, size = "size-4" }: { rating: number; size?: string }) {
  return (
    <span className="flex" aria-label={`${rating} de 5`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className={clsx(size, i < rating ? "fill-brand-plasma text-brand-plasma" : "text-zinc-300")} aria-hidden />
      ))}
    </span>
  );
}

type Mode = "order" | "product";
interface Generated {
  link: string;
  label: string;
  emailedTo: string | null;
}

function GenerateInvite({ token, onCreated }: { token: string; onCreated: () => void }) {
  const [mode, setMode] = useState<Mode>("order");
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const [products, setProducts] = useState<{ id: string; title: string; slug: string }[] | null>(null);
  const [query, setQuery] = useState("");
  const [openOrder, setOpenOrder] = useState<string | null>(null);
  const [sendEmail, setSendEmail] = useState(true);
  const [guestEmail, setGuestEmail] = useState("");
  const [guestName, setGuestName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<Generated | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    getAdminOrders(token).then(setOrders).catch(() => setOrders([]));
    listInviteProducts().then(setProducts).catch(() => setProducts([]));
  }, [token]);

  const q = norm(query.trim());
  const foundOrders = useMemo(
    () => (q && orders ? orders.filter((o) => [o.id, o.customerName, o.customerEmail].some((f) => norm(f).includes(q))).slice(0, 8) : []),
    [orders, q],
  );
  const foundProducts = useMemo(
    () => (products ? (q ? products.filter((p) => norm(p.title).includes(q)) : products).slice(0, 8) : []),
    [products, q],
  );

  function switchMode(next: Mode) {
    setMode(next);
    setQuery("");
    setError(null);
    setGenerated(null);
  }

  async function run(key: string, label: string, target: { orderItemId: number } | { productId: string }, guest = false) {
    setBusy(key);
    setError(null);
    setGenerated(null);
    try {
      if (guest && sendEmail && !guestEmail.trim()) throw new Error("Informe o e-mail do cliente (ou desmarque o envio por e-mail).");
      const res = await createReviewInvite(
        token,
        target,
        sendEmail ? { sendEmail: true, ...(guest ? { email: guestEmail.trim(), name: guestName.trim() } : {}) } : undefined,
      );
      setGenerated({ link: res.link ?? `${window.location.origin}/avaliar/${res.token}`, label, emailedTo: res.emailedTo });
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : "Não deu pra gerar o link agora.");
    } finally {
      setBusy(null);
    }
  }

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* o link já está visível pra copiar na mão */
    }
  }

  const whatsapp = generated
    ? `https://wa.me/?text=${encodeURIComponent(`Fala! Conta pra gente como ficou a ${generated.label}? Leva 1 minuto, sem login: ${generated.link}`)}`
    : "";

  return (
    <Panel>
      <PanelTitle>Enviar avaliação avulsa</PanelTitle>
      <div className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap gap-2">
          {(["order", "product"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => switchMode(m)}
              className={clsx(
                "border-2 border-black px-3 py-1.5 text-xs font-bold uppercase tracking-wide",
                mode === m ? "bg-black text-white" : "bg-white hover:bg-brand-gray",
              )}
            >
              {m === "order" ? "Por pedido" : "Por produto (sem cadastro)"}
            </button>
          ))}
        </div>
        <p className="text-sm text-zinc-600">
          {mode === "order"
            ? "Busque o pedido, escolha a peça e gere o link - o cliente avalia sem precisar logar."
            : "Pra quem comprou fora do site ou não tem cadastro: escolha a peça; quem recebe digita o próprio nome ao avaliar."}
        </p>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex flex-1 flex-col gap-1 text-xs font-bold uppercase tracking-wide">
            {mode === "order" ? "Cliente, e-mail ou nº do pedido" : "Produto"}
            <input className={inputClass} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={mode === "order" ? "Ex.: Alfredo ou PLS-183803" : "Ex.: Pink"} />
          </label>
          <label className="flex items-center gap-2 pb-2.5 text-sm">
            <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} className="size-4 accent-brand-plasma" />
            Enviar por e-mail também
          </label>
        </div>

        {mode === "product" && sendEmail && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wide">
              E-mail do cliente
              <input className={inputClass} type="email" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} placeholder="cliente@email.com" />
            </label>
            <label className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wide">
              Nome (opcional, só pro e-mail)
              <input className={inputClass} value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="João" />
            </label>
          </div>
        )}

        {mode === "order" ? (
          orders === null ? (
            <p className="text-sm text-zinc-500">Carregando pedidos...</p>
          ) : q && foundOrders.length === 0 ? (
            <p className="text-sm text-zinc-500">Nenhum pedido encontrado.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {foundOrders.map((o) => (
                <li key={o.id} className="border-2 border-black">
                  <button type="button" onClick={() => setOpenOrder((c) => (c === o.id ? null : o.id))} className="flex w-full flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-brand-gray">
                    <span className="text-sm font-bold">{o.id} · {o.customerName}</span>
                    <span className="font-mono text-xs uppercase text-zinc-500">{o.items.length} {o.items.length === 1 ? "item" : "itens"}</span>
                  </button>
                  {openOrder === o.id && (
                    <ul className="flex flex-col gap-2 border-t-2 border-black p-3">
                      {o.items.map((it: AdminOrderItem) => (
                        <li key={it.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span>{it.title} · qtd {it.quantity}</span>
                          <AdminButton tone="red" disabled={busy !== null} onClick={() => run(`i${it.id}`, it.title, { orderItemId: it.id })}>
                            <Link2 className="size-4" /> {busy === `i${it.id}` ? "Gerando..." : sendEmail ? "Gerar e enviar" : "Gerar link"}
                          </AdminButton>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )
        ) : products === null ? (
          <p className="text-sm text-zinc-500">Carregando produtos...</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {foundProducts.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-2 border-black px-3 py-2.5 text-sm">
                <span className="font-bold">{p.title}</span>
                <AdminButton tone="red" disabled={busy !== null} onClick={() => run(`p${p.id}`, p.title, { productId: p.id }, true)}>
                  <Link2 className="size-4" /> {busy === `p${p.id}` ? "Gerando..." : sendEmail ? "Gerar e enviar" : "Gerar link"}
                </AdminButton>
              </li>
            ))}
          </ul>
        )}

        {error && <p className="border-2 border-brand-plasma p-3 text-sm text-brand-plasma">{error}</p>}

        {generated && (
          <div className="flex flex-col gap-3 border-2 border-black bg-brand-gray p-4">
            <p className="text-xs font-bold uppercase tracking-wide">
              Link gerado{generated.emailedTo ? ` e enviado pra ${generated.emailedTo}` : " - mande pro cliente"}
            </p>
            <code className="break-all bg-white px-2 py-1.5 font-mono text-xs">{generated.link}</code>
            <div className="flex flex-wrap gap-2">
              <AdminButton tone="light" onClick={() => copy(generated.link)}>
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copiado!" : "Copiar"}
              </AdminButton>
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 border-2 border-black bg-white px-3 py-2 text-sm font-bold hover:bg-black hover:text-white">
                <MessageCircle className="size-4" /> WhatsApp
              </a>
              {generated.emailedTo && (
                <span className="inline-flex items-center gap-1.5 text-sm text-emerald-700">
                  <Mail className="size-4" /> E-mail enviado
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}

function InviteList({ invites }: { invites: AdminReviewInvite[] }) {
  return (
    <Panel>
      <PanelTitle>Convites enviados ({invites.length})</PanelTitle>
      {invites.length === 0 ? (
        <Empty>Nenhum convite gerado ainda.</Empty>
      ) : (
        <ul>
          {invites.map((inv) => (
            <li key={inv.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 px-5 py-3 text-sm last:border-b-0">
              <span>
                {inv.kind === "order" ? <>Pedido {inv.orderId ?? "-"}</> : <>Por produto</>} · {inv.productTitle ?? "Produto removido"}
                <span className="ml-2 text-xs text-zinc-500">{formatDate(inv.createdAt)}</span>
              </span>
              <span className={clsx("border-2 px-2 py-0.5 font-mono text-[11px] font-bold uppercase", STATUS_STYLE[inv.status])}>{STATUS_LABEL[inv.status]}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ReviewList({ token, reviews, reload }: { token: string; reviews: AdminReview[]; reload: () => void }) {
  const [confirming, setConfirming] = useState<number | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);

  async function act(id: number, fn: () => Promise<unknown>) {
    setBusy(id);
    try {
      await fn();
      reload();
    } finally {
      setBusy(null);
      setConfirming(null);
    }
  }

  return (
    <Panel>
      <PanelTitle>Avaliações ({reviews.length})</PanelTitle>
      <p className="border-b border-black/10 px-5 py-2 text-xs text-zinc-500">
        Avaliam: quem recebeu o pedido (pela conta) ou quem recebeu um link de convite. Ocultar tira da loja sem apagar.
      </p>
      {reviews.length === 0 ? (
        <Empty>Nenhuma avaliação ainda.</Empty>
      ) : (
        <ul>
          {reviews.map((r) => (
            <li key={r.id} className={clsx("flex flex-wrap gap-4 border-b border-black/10 px-5 py-4 text-sm last:border-b-0", r.isHidden && "bg-zinc-50 opacity-60")}>
              {r.photoUrl && (
                <button type="button" onClick={() => setPhoto(r.photoUrl)} className="shrink-0 border-2 border-black">
                  <Image src={r.photoUrl} alt={`Foto de ${r.author}`} width={64} height={64} unoptimized className="size-16 object-cover" />
                </button>
              )}
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <Stars rating={r.rating} />
                  <strong>{r.author}</strong>
                  {r.isGuest ? (
                    <span className="border border-black px-1.5 font-mono text-[10px] uppercase">Convidado</span>
                  ) : (
                    r.authorEmail && <span className="text-xs text-zinc-500">{r.authorEmail}</span>
                  )}
                  {r.isHidden && <span className="border border-amber-500 px-1.5 font-mono text-[10px] uppercase text-amber-700">Oculta</span>}
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {r.productTitle ?? r.productId} · {formatDate(r.createdAt)}
                  {r.instagramHandle && <> · {r.instagramHandle}</>}
                </p>
                {r.comment && <p className="mt-1.5 text-zinc-700">{r.comment}</p>}
              </div>
              <div className="flex items-start gap-2">
                <AdminButton tone="light" disabled={busy === r.id} onClick={() => act(r.id, () => setReviewHidden(token, r.id, !r.isHidden))} aria-label={r.isHidden ? "Mostrar na loja" : "Ocultar da loja"}>
                  {r.isHidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                </AdminButton>
                {confirming === r.id ? (
                  <>
                    <AdminButton tone="red" disabled={busy === r.id} onClick={() => act(r.id, () => deleteReview(token, r.id))}>
                      Apagar mesmo
                    </AdminButton>
                    <AdminButton tone="light" onClick={() => setConfirming(null)}>
                      Cancelar
                    </AdminButton>
                  </>
                ) : (
                  <AdminButton tone="light" onClick={() => setConfirming(r.id)} aria-label="Apagar avaliação">
                    <Trash2 className="size-4" />
                  </AdminButton>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {photo && (
        <button type="button" onClick={() => setPhoto(null)} className="fixed inset-0 z-[70] grid place-items-center bg-black/80 p-6" aria-label="Fechar foto">
          <Image src={photo} alt="Foto da avaliação" width={900} height={900} unoptimized className="max-h-[85vh] w-auto border-4 border-white object-contain" />
        </button>
      )}
    </Panel>
  );
}

export function AdminReviewsTab() {
  const reviewsData = useAdminData((t) => getAdminReviews(t));
  const invitesData = useAdminData((t) => getReviewInvites(t));
  if (reviewsData.error) return <LoadError error={reviewsData.error} feature="As avaliações" />;
  if (!reviewsData.data || !reviewsData.token) return <Loading />;

  return (
    <div className="flex flex-col gap-6">
      <GenerateInvite token={reviewsData.token} onCreated={invitesData.reload} />
      <InviteList invites={invitesData.data ?? []} />
      <ReviewList token={reviewsData.token} reviews={reviewsData.data} reload={reviewsData.reload} />
    </div>
  );
}
