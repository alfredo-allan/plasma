"use client";

import Link from "next/link";

import clsx from "clsx";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Landmark, MapPin, Plus, QrCode, Truck, Handshake } from "lucide-react";
import { useAuth } from "@/lib/hooks/useAuth";
import { cartSubtotalCents, clearCart, useCart } from "@/lib/shop/cart";
import { rankShipping, SHIPPING_TAG_LABEL } from "@/lib/shop/bestShipping";
import { FreeShippingNote, useFreeShipping } from "@/components/shop/FreeShippingNote";
import { formatBRL } from "@/lib/shop/format";
import { ApiError } from "@/lib/apiClient";
import { getSavedAddresses, saveAddress, type SavedAddress } from "@/lib/backend/addresses";
import { getShippingQuotes, type ShippingQuote } from "@/lib/backend/melhorEnvio";
import { submitCheckout, type PaymentMethod, type SubmitCheckoutResult } from "@/lib/backend/mercadoPago";
import type { DeliveryMethod } from "@/lib/backend/checkoutShipping";
import { formatDocument, isValidDocument, onlyDigits } from "@/lib/backend/documentValidation";
import { Field, FormAlert } from "@/components/auth/fields";
import { ShopButton } from "@/components/shop/ShopButton";
import { AddressForm } from "./AddressForm";
import { BackendRequired, isBackendMissing } from "./BackendRequired";
import { PixPanel } from "./PixPanel";
import { CardPaymentPanel, type CardPaymentHandle } from "./CardPaymentPanel";

const PAYMENT_OPTIONS: { id: PaymentMethod; label: string; hint: string; icon: typeof QrCode }[] = [
  { id: "pix", label: "PIX", hint: "Aprovação na hora, QR Code aqui mesmo", icon: QrCode },
  { id: "credito", label: "Cartão de crédito", hint: "Até 12x, aqui mesmo · juros do parcelamento por conta do cartão", icon: CreditCard },
  { id: "boleto", label: "Boleto", hint: "Compensa em até 3 dias úteis", icon: Landmark },
];

/** Mensagem amigável pros `code`s de erro do `POST /checkout` no Flask */
function checkoutError(err: unknown): string {
  if (!(err instanceof ApiError)) return "Não deu pra finalizar agora. Tenta de novo?";
  switch (err.code) {
    case "insufficient_stock":
      return `${err.message} Ajuste a quantidade no carrinho.`;
    case "product_unavailable":
    case "invalid_size":
    case "invalid_color":
      return `${err.message} Volte ao carrinho e confira os itens.`;
    case "shipping_unavailable":
      return "O frete não pôde ser calculado agora. Tente de novo ou escolha combinar a entrega.";
    case "card_rejected":
    case "card_error":
    case "invalid_installments":
      return err.message;
    case "validation_error":
      return err.details?.recipientDocument?.[0] ?? "Confira os dados do pedido.";
    default:
      return err.message;
  }
}

/**
 * Checkout (`/checkout`) - um pedido real no Flask (`POST /api/v1/checkout`):
 *  1. endereço (salvos na conta, ou um novo - fica salvo pras próximas);
 *  2. entrega: Melhor Envio (cotação pelo CEP do endereço) ou combinar com a
 *     loja;
 *  3. CPF/CNPJ do destinatário (o Melhor Envio exige pra emitir a etiqueta);
 *  4. pagamento: PIX (QR Code aqui mesmo) ou cartão/boleto (Mercado Pago).
 * O servidor confere preço, estoque, cor e tamanho de novo - o carrinho do
 * navegador nunca é a fonte da verdade.
 */
export function CheckoutView() {
  const router = useRouter();
  const { token, user, isAuthenticated, isReady } = useAuth();
  const lines = useCart();

  const [addresses, setAddresses] = useState<SavedAddress[] | null>(null);
  const [backendMissing, setBackendMissing] = useState(false);
  const [addressId, setAddressId] = useState<string | null>(null);
  const [addingAddress, setAddingAddress] = useState(false);

  const [delivery, setDelivery] = useState<DeliveryMethod>("melhor_envio");
  const [quotes, setQuotes] = useState<ShippingQuote[] | null>(null);
  const [quoteId, setQuoteId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [documentValue, setDocumentValue] = useState("");

  const [payment, setPayment] = useState<PaymentMethod>("pix");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pixResult, setPixResult] = useState<SubmitCheckoutResult | null>(null);
  // "Gerar PIX" com o endereço novo preenchido mas não salvo: salva e segue
  const [payAfterAddress, setPayAfterAddress] = useState(false);
  const addressFormRef = useRef<HTMLDivElement>(null);
  const freeShipping = useFreeShipping();
  const cardRef = useRef<CardPaymentHandle>(null);

  // precisa estar logado
  useEffect(() => {
    if (isReady && !isAuthenticated) router.replace("/login?from=/checkout");
  }, [isReady, isAuthenticated, router]);

  // carrinho vazio (e não acabou de fechar um PIX) -> volta pro carrinho
  useEffect(() => {
    if (isReady && lines.length === 0 && !pixResult && !submitting) router.replace("/carrinho");
  }, [isReady, lines.length, pixResult, submitting, router]);

  // endereços salvos
  useEffect(() => {
    if (!token) return;
    getSavedAddresses(token)
      .then((list) => {
        setAddresses(list);
        setAddressId((current) => current ?? list[0]?.id ?? null);
        if (list.length === 0) setAddingAddress(true);
      })
      .catch((err) => {
        if (isBackendMissing(err)) setBackendMissing(true);
        else setAddresses([]);
      });
  }, [token]);

  const address = useMemo(() => addresses?.find((a) => a.id === addressId) ?? null, [addresses, addressId]);

  // cotação do Melhor Envio pro CEP do endereço escolhido
  useEffect(() => {
    if (delivery !== "melhor_envio" || !address) return;
    setQuotes(null);
    setQuoteId(null);
    getShippingQuotes(
      address.cep,
      lines.map((l) => ({ productId: l.productId, quantity: l.quantity, size: l.size })),
    ).then((options) => {
      setQuotes(options);
      // já vem marcada a mais barata
      setQuoteId(rankShipping(options, (q) => q.price, (q) => q.estimatedDays).best[0]?.item.id ?? null);
    });
  }, [delivery, address, lines]);

  useEffect(() => {
    if (!payAfterAddress || !address) return;
    if (delivery === "melhor_envio" && quotes === null) return; // ainda cotando
    setPayAfterAddress(false);
    void handleSubmit();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dispara só quando endereço/cotação chegam
  }, [payAfterAddress, address, quotes, quoteId]);

  const subtotalCents = cartSubtotalCents(lines);
  const quote = quotes?.find((q) => q.id === quoteId) ?? null;
  const shippingCents = delivery === "melhor_envio" && quote ? Math.round(quote.price * 100) : 0;
  const totalCents = subtotalCents + shippingCents;
  const documentOk = isValidDocument(documentValue);

  if (pixResult?.checkout.pix) {
    return (
      <PixPanel
        orderId={pixResult.order.id}
        qrCode={pixResult.checkout.pix.qrCode}
        qrCodeBase64={pixResult.checkout.pix.qrCodeBase64}
        ticketUrl={pixResult.checkout.pix.ticketUrl}
      />
    );
  }

  if (backendMissing) return <BackendRequired feature="O checkout" />;
  if (!isReady || !isAuthenticated || addresses === null) {
    return <div className="h-96 animate-pulse bg-black/5" aria-busy="true" />;
  }

  async function handleNewAddress(input: Omit<SavedAddress, "id">) {
    if (!token) return;
    const saved = await saveAddress(token, input);
    setAddresses((list) => [...(list ?? []), saved]);
    setAddressId(saved.id);
    setAddingAddress(false);
  }

  async function handleSubmit() {
    if (!token || submitting) return;
    setError(null);
    if (!address) {
      // endereço novo preenchido e não salvo: salva por ele e continua
      const form = addressFormRef.current?.querySelector("form");
      if (addingAddress && form) {
        if (!form.checkValidity()) {
          form.reportValidity();
          addressFormRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
          return setError("Falta completar o endereço de entrega (passo 1).");
        }
        setPayAfterAddress(true);
        form.requestSubmit();
        return;
      }
      return setError("Escolha ou cadastre um endereço de entrega (passo 1).");
    }
    if (delivery === "melhor_envio") {
      if (!quote) return setError("Escolha uma opção de frete.");
      if (!documentOk) return setError("Informe um CPF ou CNPJ válido do destinatário.");
    }

    let card = null;
    if (payment === "credito") {
      card = (await cardRef.current?.getCard()) ?? null;
      if (!card) return setError("Confira os dados do cartão e as parcelas.");
    }

    setSubmitting(true);
    try {
      const result = await submitCheckout(token, {
        addressId: address.id,
        items: lines.map((l) => ({ productId: l.productId, color: l.color, size: l.size, quantity: l.quantity })),
        deliveryMethod: delivery,
        shippingQuoteId: delivery === "melhor_envio" ? quote?.id : null,
        shippingNote: delivery === "combinar_com_vendedor" ? note.trim() || null : null,
        recipientDocument: delivery === "melhor_envio" ? onlyDigits(documentValue) : documentValue ? onlyDigits(documentValue) : null,
        paymentMethod: payment,
        card,
      });
      clearCart();
      if (result.checkout.pix) {
        setPixResult(result);
        setSubmitting(false);
        window.scrollTo({ top: 0 });
        return;
      }
      if (result.checkout.card) {
        // cartão transparente: já sabemos o resultado (aprovado ou em análise)
        router.push(`/pedido/${result.order.id}?pagamento=${result.checkout.card.status}`);
        return;
      }
      // boleto: Checkout Pro do Mercado Pago (volta pra /pedido/<id>)
      window.location.href = result.checkout.initPoint ?? `/pedido/${result.order.id}`;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        // sessão expirou com a página aberta: o carrinho fica, nada foi cobrado
        router.replace("/login?from=/checkout&motivo=sessao");
        return;
      }
      setError(checkoutError(err));
      setSubmitting(false);
    }
  }

  const section = "border-2 border-black bg-brand-gray p-5 shadow-[4px_4px_0_#000] sm:p-6";
  const option = (active: boolean) =>
    clsx(
      "flex w-full cursor-pointer items-start gap-3 border-2 p-4 text-left transition-colors",
      active ? "border-black bg-white shadow-[3px_3px_0_#DD3726]" : "border-black/20 bg-white/60 hover:border-black",
    );

  return (
    <div className="grid gap-8 lg:grid-cols-[1.6fr,1fr] lg:items-start">
      <div className="flex flex-col gap-6">
        <h1 className="font-sans uppercase ~text-2xl/4xl">Finalizar compra</h1>

        {/* 1. Endereço */}
        <section className={section} aria-labelledby="co-address">
          <h2 id="co-address" className="mb-4 flex items-center gap-2 font-sans uppercase">
            <MapPin className="size-5" /> 1. Endereço de entrega
          </h2>
          <div className="flex flex-col gap-3">
            {addresses.map((a) => (
              <label key={a.id} className={option(a.id === addressId)}>
                <input
                  type="radio"
                  name="address"
                  checked={a.id === addressId}
                  onChange={() => setAddressId(a.id)}
                  className="mt-1 accent-[#DD3726]"
                />
                <span className="text-sm">
                  <strong className="block">{a.label}</strong>
                  {a.street}, {a.number}
                  {a.complement ? ` - ${a.complement}` : ""} · {a.neighborhood}
                  <br />
                  {a.city}/{a.state} · CEP {a.cep}
                </span>
              </label>
            ))}
            {addingAddress ? (
              <div ref={addressFormRef} className="border-2 border-black bg-white p-4">
                <AddressForm
                  submitLabel="Salvar e usar este endereço"
                  onSubmit={handleNewAddress}
                  onCancel={addresses.length ? () => setAddingAddress(false) : undefined}
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAddingAddress(true)}
                className="flex items-center gap-2 self-start text-sm underline underline-offset-4 hover:text-brand-plasma"
              >
                <Plus className="size-4" /> Novo endereço
              </button>
            )}
          </div>
        </section>

        {/* 2. Entrega */}
        <section className={section} aria-labelledby="co-delivery">
          <h2 id="co-delivery" className="mb-4 flex items-center gap-2 font-sans uppercase">
            <Truck className="size-5" /> 2. Entrega
          </h2>
          <FreeShippingNote className="-mt-2 mb-4" />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={option(delivery === "melhor_envio")}>
              <input type="radio" name="delivery" checked={delivery === "melhor_envio"} onChange={() => setDelivery("melhor_envio")} className="mt-1 accent-[#DD3726]" />
              <span className="text-sm">
                <strong className="block">Receber em casa</strong>
                Loggi, Jadlog, J&amp;T ou Azul - com rastreio
              </span>
            </label>
            <label className={option(delivery === "combinar_com_vendedor")}>
              <input type="radio" name="delivery" checked={delivery === "combinar_com_vendedor"} onChange={() => setDelivery("combinar_com_vendedor")} className="mt-1 accent-[#DD3726]" />
              <span className="text-sm">
                <strong className="flex items-center gap-1.5">
                  <Handshake className="size-4" /> Combinar com a loja
                </strong>
                Retirada ou entrega em SP - a gente te chama
              </span>
            </label>
          </div>

          {delivery === "melhor_envio" ? (
            <div className="mt-5 flex flex-col gap-4">
              {!address ? (
                <p className="text-sm text-zinc-600">Escolha um endereço pra cotar o frete.</p>
              ) : quotes === null ? (
                <p className="text-sm text-zinc-600" aria-busy="true">Cotando frete pro CEP {address.cep}…</p>
              ) : quotes.length === 0 ? (
                <FormAlert>Não encontramos opções de frete pra esse CEP. Tente combinar a entrega com a loja.</FormAlert>
              ) : freeShipping && quote ? (
                // frete grátis: nada pra escolher - o sistema já fica com a
                // opção grátis (a mais barata) e só mostra quando chega
                <div className="flex items-center gap-3 border-2 border-black bg-white p-4 shadow-[3px_3px_0_#DD3726]" data-testid="free-shipping-auto">
                  <Truck className="size-6 shrink-0 text-brand-plasma" aria-hidden />
                  <span className="flex-1 text-sm">
                    <strong className="block uppercase">{quote.price === 0 ? "Frete grátis" : `Frete ${formatBRL(Math.round(quote.price * 100))}`}</strong>
                    Chega em até <strong>{quote.estimatedDays} dias úteis</strong> · com rastreio
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {(() => {
                    // só as melhores (mais barata, mais rápida, custo-benefício)
                    const shown = rankShipping(quotes, (q) => q.price, (q) => q.estimatedDays).best;
                    return (
                      <>
                        {shown.map(({ item: q, tags }) => (
                          <label key={q.id} className={option(q.id === quoteId)}>
                            <input type="radio" name="quote" checked={q.id === quoteId} onChange={() => setQuoteId(q.id)} className="mt-1 accent-[#DD3726]" />
                            <span className="flex flex-1 items-center justify-between gap-3 text-sm">
                              <span>
                                <strong>{q.carrier}</strong> · {q.service}
                                {tags.map((t) => (
                                  <span key={t} className="ml-1.5 inline-block border border-black bg-brand-pink px-1.5 align-middle font-mono text-[10px] font-bold uppercase">
                                    {SHIPPING_TAG_LABEL[t]}
                                  </span>
                                ))}
                                <span className="block text-xs text-zinc-500">até {q.estimatedDays} dias úteis</span>
                              </span>
                              <strong>{q.price === 0 ? "Grátis" : formatBRL(Math.round(q.price * 100))}</strong>
                            </span>
                          </label>
                        ))}
                      </>
                    );
                  })()}
                </div>
              )}
              <Field
                label="CPF ou CNPJ de quem vai receber"
                value={documentValue}
                onChange={(e) => setDocumentValue(formatDocument(e.target.value))}
                inputMode="numeric"
                placeholder="000.000.000-00"
                error={documentValue && !documentOk ? "Documento inválido." : undefined}
                hint="A transportadora exige pra emitir a etiqueta."
              />
            </div>
          ) : (
            <label className="mt-5 flex flex-col gap-1.5 text-sm text-zinc-700">
              Recado pra loja (opcional)
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                rows={3}
                placeholder="Ex.: prefiro retirar na pista do Anhangabaú no sábado"
                className="border-2 border-black bg-white p-3 text-base shadow-[3px_3px_0_#000] outline-none focus:shadow-[3px_3px_0_#DD3726]"
              />
            </label>
          )}
        </section>

        {/* 3. Pagamento */}
        <section className={section} aria-labelledby="co-payment">
          <h2 id="co-payment" className="mb-4 flex items-center gap-2 font-sans uppercase">
            <CreditCard className="size-5" /> 3. Pagamento
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {PAYMENT_OPTIONS.map(({ id, label, hint, icon: Icon }) => (
              <label key={id} className={option(payment === id)}>
                <input type="radio" name="payment" checked={payment === id} onChange={() => setPayment(id)} className="sr-only" />
                <span className="flex flex-col gap-1 text-sm">
                  <Icon className="size-6" />
                  <strong>{label}</strong>
                  <span className="text-xs text-zinc-500">{hint}</span>
                </span>
              </label>
            ))}
          </div>
          {payment === "credito" && (
            <div className="mt-5">
              <CardPaymentPanel ref={cardRef} amountCents={totalCents} payerEmail={user?.email} />
            </div>
          )}
        </section>
      </div>

      {/* Resumo */}
      <aside className="flex flex-col gap-5 border-2 border-black bg-white p-6 shadow-[6px_6px_0_#000] lg:sticky lg:top-32">
        <h2 className="font-sans uppercase ~text-lg/xl">Resumo do pedido</h2>
        <ul className="flex flex-col gap-2 text-sm">
          {lines.map((l) => (
            <li key={`${l.productId}-${l.color}-${l.size}`} className="flex justify-between gap-3">
              <span>
                {l.quantity}× {l.name}
                <span className="block text-xs text-zinc-500">
                  {l.color} · {l.size}
                </span>
              </span>
              <span className="shrink-0">{formatBRL(l.priceCents * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="flex flex-col gap-2 border-t-2 border-black pt-4 text-sm">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{formatBRL(subtotalCents)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Frete</dt>
            <dd className={quote && shippingCents === 0 ? "font-bold text-emerald-700" : undefined}>
              {delivery === "combinar_com_vendedor" ? "a combinar" : quote ? (shippingCents === 0 ? "Grátis" : formatBRL(shippingCents)) : "-"}
            </dd>
          </div>
          <div className="flex justify-between font-sans text-lg uppercase">
            <dt>Total</dt>
            <dd>{formatBRL(totalCents)}</dd>
          </div>
        </dl>
        {error && <FormAlert>{error}</FormAlert>}
        <ShopButton size="lg" className="w-full" disabled={submitting} onClick={handleSubmit}>
          {submitting ? "Processando…" : payment === "pix" ? "Gerar PIX" : payment === "credito" ? "Pagar com cartão" : "Ir para o pagamento"}
        </ShopButton>
          <p className="text-center text-xs text-zinc-500">
            Ao finalizar, você concorda com os{" "}
            <Link href="/termos" className="underline underline-offset-2 hover:text-brand-plasma">Termos de Uso</Link> e a{" "}
            <Link href="/privacidade" className="underline underline-offset-2 hover:text-brand-plasma">Política de Privacidade</Link>. Trocas em{" "}
            <Link href="/trocas" className="underline underline-offset-2 hover:text-brand-plasma">Trocas e Devoluções</Link>.
          </p>
        <p className="text-center text-xs text-zinc-500">Pagamento processado pelo Mercado Pago.</p>
      </aside>
    </div>
  );
}
