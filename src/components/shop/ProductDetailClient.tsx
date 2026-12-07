"use client";

import { useEffect, useMemo, useState } from "react";
import { colorParam } from "@/lib/shop/colorCards";
import clsx from "clsx";
import Link from "next/link";
import { Heart, ShoppingBag } from "lucide-react";
import { Product } from "@/lib/shop/types";
import { CATEGORIES } from "@/lib/shop/mock-data";
// (CATEGORIES só traz os nomes das 4 categorias - fixos nos dois modos)
import { useFavorites } from "@/lib/hooks/useFavorites";
import { addToCart } from "@/lib/shop/cart";
import { Breadcrumbs } from "./Breadcrumbs";
import { ImageGallery } from "./ImageGallery";
import { ColorSwatchSelector } from "./ColorSwatchSelector";
import { SizeSelector } from "./SizeSelector";
import { PriceBlock } from "./PriceBlock";
import { StarRating } from "./StarRating";
import { CouponTag } from "./CouponTag";
import { ProductReviews } from "./ProductReviews";
import { ShippingCalculator } from "./ShippingCalculator";
import { SpecsAccordion } from "./SpecsAccordion";
import { ShareActions } from "./ShareActions";
import { NotifyMeBox } from "./NotifyMeBox";
import { SizeChartDialog } from "./SizeChartDialog";
import { ShopButton } from "./ShopButton";
import { StickyAddToCartBar } from "./StickyAddToCartBar";
import { InterestBadge } from "./InterestBadge";

export function ProductDetailClient({ product }: { product: Product }) {
  const [variantId, setVariantId] = useState(product.variants[0].id);

  // `?cor=off-white` (card de cor da vitrine, link compartilhado): abre
  // nessa cor. Lido no navegador - a página continua estática/ISR.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("cor");
    const match = wanted && product.variants.find((v) => colorParam(v.colorName) === wanted);
    if (match) setVariantId(match.id);
  }, [product.variants]);

  /** Troca a cor e deixa a URL igual - quem copiar o link leva a cor junto */
  function selectVariant(id: string) {
    setVariantId(id);
    const v = product.variants.find((x) => x.id === id);
    if (!v) return;
    const url = new URL(window.location.href);
    if (v.id === product.variants[0].id) url.searchParams.delete("cor");
    else url.searchParams.set("cor", colorParam(v.colorName));
    window.history.replaceState(window.history.state, "", url);
  }
  const [size, setSize] = useState<string | null>(null);
  const [chartOpen, setChartOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "error" | "added"; text: string } | null>(null);
  const { isFavorite, toggleFavorite, hydrated } = useFavorites();

  const variant = useMemo(
    () => product.variants.find((v) => v.id === variantId) ?? product.variants[0],
    [product.variants, variantId]
  );

  const category = CATEGORIES.find((c) => c.slug === product.category);
  const favorite = hydrated && isFavorite(product.id);

  const soldOut = variant.sizes.every((s) => !s.available);
  // Vindo do backend: "Em breve" ou esgotado -> "Avise-me" no lugar da compra
  const waitReason = product.availability === "coming_soon" || product.availability === "sold_out" ? product.availability : null;
  const comingSoon = waitReason === "coming_soon";
  // Sem compra (em breve / esgotado), os tamanhos viram ESCOLHA do
  // interesse ("quero o M") - clicáveis, e o tamanho vai junto pra lista.
  const sizeOptions = waitReason ? variant.sizes.map((s) => ({ ...s, available: true })) : variant.sizes;
  // +1 na hora quando a pessoa entra na lista (o número do servidor tem cache de 60s)
  const [joinedNow, setJoinedNow] = useState(0);
  const interest = (product.interestCount ?? 0) + joinedNow;

  function handleAddToCart() {
    if (soldOut) {
      setFeedback({ tone: "error", text: "Essa cor está esgotada no momento." });
      return;
    }
    if (!size) {
      setFeedback({ tone: "error", text: "Escolhe um tamanho antes, hein?" });
      return;
    }
    addToCart({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      imageUrl: variant.images[0] ?? "",
      category: product.category,
      color: variant.colorName,
      size,
      priceCents: product.priceCents,
    });
    setFeedback({ tone: "added", text: `${product.name} (${variant.colorName}, tam. ${size}) no carrinho!` });
  }

  return (
    <div className="pb-28 lg:pb-0">
      <div className="~mb-6/8">
        <Breadcrumbs
          items={[
            { label: "Página Inicial", href: "/" },
            { label: category?.pluralName ?? product.category, href: `/categorias/${product.category}` },
            { label: product.name },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.2fr,1fr] lg:items-start">
        <ImageGallery key={variant.id} images={variant.images} alt={product.name} category={product.category} />

        <div className="flex flex-col gap-6 lg:sticky lg:top-32">
          <div className="flex flex-col gap-2">
            {comingSoon && <InterestBadge size="lg" className="mb-2 self-start" cta="Ainda não está à venda" />}
            <p className="text-sm text-zinc-500">{product.subtitle}</p>
            <h1 className="font-sans uppercase leading-tight ~text-2xl/4xl">{product.name}</h1>
            {comingSoon ? (
              <p className="text-sm font-medium" data-testid="interest-count">
                {interest > 0 ? (
                  <>
                    🔥 <strong>{interest}</strong> {interest === 1 ? "pessoa já demonstrou" : "pessoas já demonstraram"} interesse
                  </>
                ) : (
                  "Seja a primeira pessoa a demonstrar interesse."
                )}
              </p>
            ) : (
              <a href="#avaliacoes" className="hover:opacity-80" aria-label="Ver avaliações">
                <StarRating rating={product.reviews.average} count={product.reviews.count} />
              </a>
            )}
          </div>

          <PriceBlock
            priceCents={product.priceCents}
            compareAtPriceCents={product.compareAtPriceCents}
            installments={product.installments}
            size="lg"
          />

          {product.couponCode && <CouponTag code={product.couponCode} />}

          <ColorSwatchSelector
            variants={product.variants}
            selectedId={variant.id}
            onSelect={(id) => {
              selectVariant(id);
              setSize(null);
            }}
          />

          <SizeSelector
            label={waitReason ? "Tamanho que você quer (opcional)" : undefined}
            sizes={sizeOptions}
            selected={size}
            onSelect={setSize}
            onOpenChart={() => setChartOpen(true)}
          />
          <SizeChartDialog
            open={chartOpen}
            onClose={() => setChartOpen(false)}
            productName={product.name}
            sizes={variant.sizes.map((s) => s.label)}
            chart={product.sizeChart ?? []}
            selected={size}
          />

          {feedback && (
            <p
              role="status"
              className={clsx(
                "flex flex-wrap items-center gap-x-3 text-sm font-medium",
                feedback.tone === "error" ? "text-brand-plasma" : "text-emerald-700",
              )}
            >
              {feedback.text}
              {feedback.tone === "added" && (
                <Link href="/carrinho" className="underline underline-offset-4 hover:text-black">
                  Ver carrinho →
                </Link>
              )}
            </p>
          )}

          {waitReason && (
            <NotifyMeBox
              productId={product.id}
              productName={product.name}
              reason={waitReason}
              sizes={variant.sizes.map((s) => s.label)}
              selectedSize={size}
              onJoined={() => setJoinedNow(1)}
            />
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            {!waitReason && (
              <ShopButton onClick={handleAddToCart} size="lg" className="flex-1">
                <ShoppingBag className="size-5" /> {soldOut ? "Esgotado" : "Adicionar ao Carrinho"}
              </ShopButton>
            )}
            <ShopButton
              color="outline"
              size="lg"
              onClick={() => toggleFavorite(product.id)}
              className={waitReason ? "flex-1" : undefined}
              aria-pressed={favorite}
            >
              <Heart className={clsx("size-5", favorite && "fill-brand-plasma text-brand-plasma")} />
              Favoritar
            </ShopButton>
          </div>

          <ShareActions productName={product.name} />

          {!comingSoon && <ShippingCalculator items={[{ productId: product.id, quantity: 1, size }]} />}

          <SpecsAccordion product={product} />
        </div>
      </div>

      <ProductReviews slug={product.slug} />

      {!waitReason && <StickyAddToCartBar priceCents={product.priceCents} onAddToCart={handleAddToCart} />}
    </div>
  );
}
