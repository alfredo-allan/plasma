"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { formatBRL } from "@/lib/shop/format";
import { getPaymentsConfig, type CardInput, type PaymentsConfig } from "@/lib/backend/mercadoPago";

/**
 * Cartão TRANSPARENTE (o cliente não sai do site) com o Card Payment Brick
 * oficial do Mercado Pago. O formulário do cartão roda num iframe do próprio
 * Mercado Pago (SDK carregado de sdk.mercadopago.com) e devolve só um TOKEN -
 * o número do cartão nunca passa pelo nosso servidor.
 *
 * Parcelas: o Brick lista as opções que o Mercado Pago calcula pro cartão e
 * já mostra o valor de cada parcela COM o juros (pago pelo cliente).
 *
 * Sem credencial no servidor (modo teste/mock), mostra um formulário de teste
 * que simula o pagamento - nada é cobrado.
 */

export type CardPaymentHandle = {
  /** Valida o formulário e devolve os dados do cartão (ou null se inválido) */
  getCard: () => Promise<CardInput | null>;
};

type Props = { amountCents: number; payerEmail?: string };

type BrickController = { getFormData: () => Promise<Record<string, unknown> | null>; unmount: () => void };
type MPInstance = { bricks: () => { create: (name: string, container: string, settings: unknown) => Promise<BrickController> } };
declare global {
  interface Window {
    MercadoPago?: new (publicKey: string, options?: { locale?: string }) => MPInstance;
  }
}

const SDK_URL = "https://sdk.mercadopago.com/js/v2";
const CONTAINER_ID = "plasma-card-brick";

function loadSdk(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("ssr"));
  if (window.MercadoPago) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SDK_URL}"]`);
    const script = existing ?? document.createElement("script");
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener("error", () => reject(new Error("sdk")), { once: true });
    if (!existing) {
      script.src = SDK_URL;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

export const CardPaymentPanel = forwardRef<CardPaymentHandle, Props>(function CardPaymentPanel({ amountCents, payerEmail }, ref) {
  const [config, setConfig] = useState<PaymentsConfig | null>(null);
  const [loadError, setLoadError] = useState(false);
  const brick = useRef<BrickController | null>(null);
  // modo teste
  const [mockInstallments, setMockInstallments] = useState(1);

  useEffect(() => {
    getPaymentsConfig()
      .then(setConfig)
      .catch(() => setLoadError(true));
  }, []);

  // (re)cria o Brick quando o total muda (troca de frete) - as parcelas
  // dependem do valor
  useEffect(() => {
    if (!config?.publicKey || amountCents <= 0) return;
    let cancelled = false;
    loadSdk()
      .then(async () => {
        if (cancelled || !window.MercadoPago) return;
        brick.current?.unmount();
        const mp = new window.MercadoPago(config.publicKey!, { locale: "pt-BR" });
        brick.current = await mp.bricks().create("cardPayment", CONTAINER_ID, {
          initialization: { amount: amountCents / 100, payer: payerEmail ? { email: payerEmail } : undefined },
          customization: {
            paymentMethods: { maxInstallments: config.maxInstallments },
            // o botão de pagar é o nosso (valida endereço/frete antes)
            visual: { hidePaymentButton: true, style: { theme: "default" } },
          },
          callbacks: {
            onReady: () => {},
            onError: () => setLoadError(true),
          },
        });
      })
      .catch(() => setLoadError(true));
    return () => {
      cancelled = true;
    };
  }, [config, amountCents, payerEmail]);

  useEffect(() => () => brick.current?.unmount(), []);

  useImperativeHandle(
    ref,
    () => ({
      async getCard() {
        if (config?.mock) {
          return { token: `mock-token-${Date.now()}`, paymentMethodId: "master", issuerId: null, installments: mockInstallments };
        }
        if (!brick.current) return null;
        const data = (await brick.current.getFormData()) as {
          token?: string;
          payment_method_id?: string;
          issuer_id?: string | number;
          installments?: number;
          payer?: { email?: string; identification?: { type?: string; number?: string } };
        } | null;
        if (!data?.token || !data.payment_method_id) return null;
        return {
          token: data.token,
          paymentMethodId: data.payment_method_id,
          issuerId: data.issuer_id != null ? String(data.issuer_id) : null,
          installments: Number(data.installments || 1),
          payerEmail: data.payer?.email ?? null,
          identificationType: data.payer?.identification?.type ?? null,
          identificationNumber: data.payer?.identification?.number ?? null,
        };
      },
    }),
    [config, mockInstallments],
  );

  if (loadError) {
    return (
      <p className="border-2 border-black bg-brand-pink/50 p-3 text-sm" role="alert">
        Não deu pra carregar o formulário do cartão agora. Tente de novo em instantes ou pague com Pix.
      </p>
    );
  }
  if (!config) return <div className="h-40 animate-pulse bg-black/5" aria-busy="true" />;

  if (config.mock) {
    const total = amountCents / 100;
    const simulated = mockInstallments === 1 ? total : total * (1 + 0.0299 * mockInstallments);
    return (
      <div className="flex flex-col gap-3 border-2 border-dashed border-black/40 bg-zinc-50 p-4 text-sm" data-testid="card-mock">
        <p>
          <strong>Modo de teste:</strong> o Mercado Pago ainda não está conectado no servidor. Aqui você simula o pagamento com cartão - nada é
          cobrado. Com as credenciais reais, aparece o formulário oficial do Mercado Pago.
        </p>
        <label className="flex flex-col gap-1 font-bold">
          Parcelas
          <select
            value={mockInstallments}
            onChange={(e) => setMockInstallments(Number(e.target.value))}
            className="h-11 border-2 border-black bg-white px-2 font-normal"
          >
            {Array.from({ length: config.maxInstallments }, (_, i) => i + 1).map((n) => {
              const t = n === 1 ? total : total * (1 + 0.0299 * n);
              return (
                <option key={n} value={n}>
                  {n}x de {formatBRL(Math.round((t / n) * 100))}
                  {n > 1 ? ` (total ${formatBRL(Math.round(t * 100))})` : " sem juros"}
                </option>
              );
            })}
          </select>
        </label>
        {mockInstallments > 1 && (
          <p className="text-xs text-zinc-600">
            Simulação: juros do parcelamento por conta do cartão - total de {formatBRL(Math.round(simulated * 100))}. O valor real vem do Mercado Pago.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div id={CONTAINER_ID} />
      <p className="text-xs text-zinc-500">
        À vista sem juros. Parcelado: o juros do parcelamento é cobrado pelo cartão e já aparece no valor de cada parcela.
      </p>
    </div>
  );
});
