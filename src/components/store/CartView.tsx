"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingBag, Trash2, UserRound } from "lucide-react";
import {
  MAX_QUANTITY_PER_LINE,
  cartSubtotalCents,
  lineKey,
  removeLine,
  setLineQuantity,
  useCart,
} from "@/lib/shop/cart";
import { formatBRL } from "@/lib/shop/format";
import { useAuth } from "@/lib/hooks/useAuth";
import { ShopButton } from "@/components/shop/ShopButton";
import { ProductImage } from "@/components/shop/ProductImage";
import { ShippingCalculator } from "@/components/shop/ShippingCalculator";
import { useFreeShipping } from "@/components/shop/FreeShippingNote";
import { QuantityStepper } from "./QuantityStepper";
import type { CategorySlug } from "@/lib/shop/types";

/**
 * Carrinho (`/carrinho`). Itens no LocalStorage; o frete aqui é só
 * simulação (o de verdade é escolhido no checkout, com o endereço). Pra
 * finalizar precisa estar logado - o checkout é por conta.
 */
export function CartView() {
  const lines = useCart();
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const freeShipping = useFreeShipping();
  const subtotal = cartSubtotalCents(lines);
  const count = lines.reduce((sum, l) => sum + l.quantity, 0);

  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-center gap-5 border-2 border-black bg-brand-gray px-6 py-16 text-center shadow-[6px_6px_0_#000]">
        <ShoppingBag className="size-12" strokeWidth={1.5} />
        <h1 className="font-sans uppercase ~text-2xl/4xl">Carrinho vazio</h1>
        <p className="max-w-sm text-sm text-zinc-600">Bora escolher o kit da próxima sessão?</p>
        <ShopButton onClick={() => router.push("/categorias/camisetas")}>Ver camisetas</ShopButton>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.6fr,1fr] lg:items-start">
      <section>
        <h1 className="mb-6 font-sans uppercase ~text-2xl/4xl">
          Carrinho <span className="text-zinc-400">({count})</span>
        </h1>
        <ul className="flex flex-col border-2 border-black bg-white">
          {lines.map((line) => {
            const key = lineKey(line);
            return (
              <li key={key} className="flex gap-4 border-b-2 border-black p-4 last:border-b-0 sm:gap-6 sm:p-5">
                <Link href={`/produtos/${line.slug}`} className="relative size-24 shrink-0 bg-brand-gray sm:size-28">
                  <ProductImage
                    src={line.imageUrl}
                    category={line.category as CategorySlug}
                    alt={line.name}
                    fill
                    sizes="112px"
                    className="object-contain p-2"
                  />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-start justify-between gap-3">
                    <Link href={`/produtos/${line.slug}`} className="font-sans uppercase leading-tight hover:text-brand-plasma">
                      {line.name}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeLine(key)}
                      aria-label={`Remover ${line.name}`}
                      className="shrink-0 text-zinc-400 hover:text-brand-plasma"
                    >
                      <Trash2 className="size-5" />
                    </button>
                  </div>
                  <p className="text-xs text-zinc-500">
                    {line.color} · Tam. {line.size}
                  </p>
                  <div className="mt-auto flex flex-wrap items-end justify-between gap-3">
                    <QuantityStepper
                      value={line.quantity}
                      max={MAX_QUANTITY_PER_LINE}
                      onChange={(q) => setLineQuantity(key, q)}
                      label={line.name}
                    />
                    <span className="font-bold">{formatBRL(line.priceCents * line.quantity)}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <aside className="flex flex-col gap-6 border-2 border-black bg-brand-gray p-6 shadow-[6px_6px_0_#000] lg:sticky lg:top-32">
        <h2 className="font-sans uppercase ~text-lg/xl">Resumo</h2>
        <dl className="flex flex-col gap-2 text-sm">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd className="font-bold">{formatBRL(subtotal)}</dd>
          </div>
          <div className="flex justify-between text-zinc-500">
            <dt>Frete</dt>
            <dd className={freeShipping ? "font-bold text-black" : undefined}>{freeShipping ? "Grátis" : "calculado no checkout"}</dd>
          </div>
        </dl>
        {isAuthenticated ? (
          <ShopButton size="lg" className="w-full" onClick={() => router.push("/checkout")}>
            Finalizar compra
          </ShopButton>
        ) : (
          // sem conta não fecha pedido - avisa ANTES, pra não parecer erro
          <div className="flex flex-col gap-3 border-2 border-black bg-white p-4" data-testid="cart-login-needed">
            <p className="flex items-start gap-2 text-sm">
              <UserRound className="mt-0.5 size-4 shrink-0 text-brand-plasma" />
              <span>
                <strong>Pra fechar o pedido você precisa de uma conta.</strong> Leva 1 minuto, e é por ela que você acompanha a entrega. Seu
                carrinho fica guardado.
              </span>
            </p>
            <ShopButton size="lg" className="w-full" onClick={() => router.push("/login?modo=cadastro&from=/checkout")}>
              Criar conta e finalizar
            </ShopButton>
            <button
              type="button"
              onClick={() => router.push("/login?from=/checkout")}
              className="text-sm font-bold underline underline-offset-4 hover:text-brand-plasma"
            >
              Já tenho conta - entrar
            </button>
          </div>
        )}
        <ShippingCalculator items={lines.map((l) => ({ productId: l.productId, quantity: l.quantity, size: l.size }))} />
      </aside>
    </div>
  );
}
