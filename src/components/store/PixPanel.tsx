"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, CircleCheckBig, Copy, ShieldCheck, XCircle } from "lucide-react";
import { ShopButton } from "@/components/shop/ShopButton";
import { useAuth } from "@/lib/hooks/useAuth";
import { usePaymentStatus } from "@/lib/hooks/usePaymentStatus";

type Props = {
  orderId: string;
  qrCode: string;
  qrCodeBase64: string;
  ticketUrl?: string;
};

/**
 * PIX "inline" (fluxo do Flask: o pagamento nasce no checkout, sem sair do
 * site): QR Code + copia-e-cola, com CONFIRMAÇÃO AO VIVO - a tela fica
 * perguntando à API se o Pix caiu (ver `usePaymentStatus`) e troca sozinha
 * pra "Pagamento aprovado!" assim que o Mercado Pago confirma, sem a pessoa
 * precisar recarregar nada.
 */
export function PixPanel({ orderId, qrCode, qrCodeBase64, ticketUrl }: Props) {
  const { token } = useAuth();
  const router = useRouter();
  const { paid, failed, checking } = usePaymentStatus(token, orderId);
  const [copied, setCopied] = useState(false);

  // celular vibra quando o pagamento cai (onde o navegador deixa)
  useEffect(() => {
    if (paid) {
      try {
        navigator.vibrate?.([90, 50, 140]);
      } catch {
        /* sem vibração - tudo bem */
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [paid]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(qrCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      /* navegador sem clipboard - o texto está visível pra copiar na mão */
    }
  }

  if (paid) {
    return (
      <div
        role="status"
        aria-live="assertive"
        className="mx-auto flex max-w-lg animate-[pix-pop_.45s_ease-out] flex-col items-center gap-5 border-4 border-black bg-white p-8 text-center shadow-[8px_8px_0_#DD3726] sm:p-12"
      >
        <style>{`@keyframes pix-pop{0%{transform:scale(.92);opacity:0}70%{transform:scale(1.02)}100%{transform:scale(1);opacity:1}}`}</style>
        <span className="flex size-20 items-center justify-center rounded-full border-4 border-black bg-emerald-500 text-white shadow-[4px_4px_0_#000]">
          <CircleCheckBig className="size-11" strokeWidth={2.5} />
        </span>
        <p className="text-xs uppercase tracking-[0.25em] text-zinc-500">Pedido {orderId}</p>
        <h1 className="font-sans uppercase leading-none ~text-3xl/5xl">Pagamento aprovado!</h1>
        <p className="text-sm text-zinc-600">
          Seu Pix caiu e o pedido já está com a gente. Agora é separar, embalar com a sua <strong>nota de autenticidade</strong> e mandar.
          A confirmação também vai pro seu e-mail.
        </p>
        <ShopButton type="button" onClick={() => router.push(`/pedido/${orderId}`)} size="lg" className="w-full">
          Acompanhar pedido
        </ShopButton>
        <Link href="/produtos" className="text-sm underline underline-offset-4 hover:text-brand-plasma">
          Continuar comprando
        </Link>
      </div>
    );
  }

  if (failed) {
    return (
      <div role="alert" className="mx-auto flex max-w-lg flex-col items-center gap-5 border-4 border-black bg-white p-8 text-center shadow-[8px_8px_0_#000]">
        <XCircle className="size-16 text-brand-plasma" />
        <h1 className="font-sans uppercase leading-none ~text-2xl/4xl">Pix não confirmado</h1>
        <p className="text-sm text-zinc-600">
          O pagamento do pedido {orderId} expirou ou foi recusado e nada foi cobrado. As peças voltaram pro estoque - dá pra montar o
          pedido de novo.
        </p>
        <ShopButton type="button" onClick={() => router.push("/carrinho")} className="w-full">
          Voltar pro carrinho
        </ShopButton>
      </div>
    );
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

      {/* confirmação ao vivo */}
      <div role="status" aria-live="polite" className="flex w-full items-center gap-3 border-2 border-black bg-white px-4 py-3 text-left text-sm">
        <span className="relative flex size-3 shrink-0" aria-hidden>
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand-plasma opacity-60" />
          <span className="relative inline-flex size-3 rounded-full bg-brand-plasma" />
        </span>
        <span>
          <strong>Aguardando o pagamento…</strong>
          <span className="block text-xs text-zinc-500">
            {checking ? "Conferindo agora" : "Esta tela confirma sozinha assim que o Pix cair - pode deixar aberta."}
          </span>
        </span>
        <ShieldCheck className="ml-auto size-5 shrink-0 text-zinc-400" aria-hidden />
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
