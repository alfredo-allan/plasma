"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { ShopButton } from "@/components/shop/ShopButton";

type Props = {
  orderId: string;
  qrCode: string;
  qrCodeBase64: string;
  ticketUrl?: string;
};

/**
 * PIX "inline" (fluxo do Flask: o pagamento nasce no checkout, sem sair do
 * site): QR Code + copia-e-cola. A confirmação chega pelo webhook do Mercado
 * Pago - a página do pedido mostra o status atualizado.
 */
export function PixPanel({ orderId, qrCode, qrCodeBase64, ticketUrl }: Props) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(qrCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      /* navegador sem clipboard - o texto está visível pra copiar na mão */
    }
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-6 border-2 border-black bg-brand-gray p-6 text-center shadow-[6px_6px_0_#000] sm:p-10">
      <p className="text-xs uppercase tracking-[0.25em] text-zinc-500">Pedido {orderId}</p>
      <h1 className="font-sans uppercase leading-none ~text-2xl/4xl">Pague com PIX</h1>
      <p className="text-sm text-zinc-600">
        Abra o app do seu banco, escolha <strong>PIX → Ler QR Code</strong> ou use o código copia-e-cola.
      </p>

      {qrCodeBase64 && (
        // eslint-disable-next-line @next/next/no-img-element -- imagem base64 gerada pelo Mercado Pago
        <img
          src={`data:image/png;base64,${qrCodeBase64}`}
          alt="QR Code do PIX"
          className="size-56 border-2 border-black bg-white p-2"
        />
      )}

      <div className="flex w-full flex-col gap-2">
        <code className="max-h-24 overflow-auto break-all border-2 border-black bg-white p-3 text-left text-xs">{qrCode}</code>
        <ShopButton type="button" onClick={copy} className="w-full">
          {copied ? <Check className="size-5" /> : <Copy className="size-5" />}
          {copied ? "Código copiado!" : "Copiar código PIX"}
        </ShopButton>
      </div>

      <div className="flex flex-wrap justify-center gap-4 text-sm">
        <Link href={`/pedido/${orderId}`} className="underline underline-offset-4 hover:text-brand-plasma">
          Acompanhar pedido
        </Link>
        {ticketUrl && (
          <a href={ticketUrl} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-brand-plasma">
            Abrir no Mercado Pago
          </a>
        )}
      </div>
    </div>
  );
}
