"use client";

import Image from "next/image";
import clsx from "clsx";
import { useEffect, useState } from "react";
import { AtSign, Star } from "lucide-react";
import { getProductReviews, type ProductReviewsPage } from "@/lib/backend/reviews";

/**
 * Avaliações reais da peça (página do produto). Vêm de quem recebeu o pedido
 * ou de quem recebeu um link de convite da loja - nada inventado. Só aparece
 * quando existe pelo menos uma.
 */
const INITIAL = 4;

function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className="flex" aria-label={`${rating.toFixed(1)} de 5`}>
      {[1, 2, 3, 4, 5].map((v) => (
        <Star key={v} className={clsx(className ?? "size-4", rating >= v - 0.25 ? "fill-brand-plasma text-brand-plasma" : "text-zinc-300")} aria-hidden />
      ))}
    </span>
  );
}

export function ProductReviews({ slug }: { slug: string }) {
  const [data, setData] = useState<ProductReviewsPage | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);

  useEffect(() => {
    getProductReviews(slug).then(setData).catch(() => setData(null));
  }, [slug]);

  if (!data || data.items.length === 0) return null;
  const list = showAll ? data.items : data.items.slice(0, INITIAL);

  return (
    <section id="avaliacoes" className="mt-16 scroll-mt-32" aria-labelledby="avaliacoes-titulo">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b-2 border-black pb-4">
        <h2 id="avaliacoes-titulo" className="font-sans uppercase ~text-2xl/4xl">Quem usa, conta</h2>
        <div className="flex items-center gap-3">
          <span className="font-sans ~text-3xl/5xl">{data.rating.toFixed(1)}</span>
          <div>
            <Stars rating={data.rating} className="size-5" />
            <p className="font-mono text-xs text-zinc-500">
              {data.reviewCount} {data.reviewCount === 1 ? "avaliação" : "avaliações"}
            </p>
          </div>
        </div>
      </div>

      <ul className="grid gap-4 md:grid-cols-2">
        {list.map((r) => (
          <li key={r.id} className="flex gap-4 border-2 border-black bg-white p-4 [box-shadow:4px_4px_0_#000]">
            {r.photoUrl && (
              <button type="button" onClick={() => setPhoto(r.photoUrl)} className="shrink-0 self-start border-2 border-black" aria-label={`Ver foto de ${r.author}`}>
                <Image src={r.photoUrl} alt={`${r.author} usando a peça`} width={96} height={96} unoptimized className="size-20 object-cover sm:size-24" />
              </button>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Stars rating={r.rating} />
                <strong className="text-sm">{r.author}</strong>
                <span className="font-mono text-xs text-zinc-500">{new Date(r.createdAt).toLocaleDateString("pt-BR")}</span>
              </div>
              {r.comment && <p className="mt-2 text-sm leading-relaxed text-zinc-800">{r.comment}</p>}
              {r.instagramHandle && (
                <a
                  href={`https://instagram.com/${r.instagramHandle.replace(/^@/, "")}`}
                  target="_blank"
                  rel="noopener noreferrer nofollow ugc"
                  className="mt-2 inline-flex items-center gap-1 font-mono text-xs text-zinc-600 hover:text-brand-plasma"
                >
                  <AtSign className="size-3.5" /> @{r.instagramHandle.replace(/^@/, "")}
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>

      {data.items.length > INITIAL && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-6 font-bold underline underline-offset-4 hover:text-brand-plasma">
          {showAll ? "Mostrar menos" : `Ver todas as ${data.items.length} avaliações`}
        </button>
      )}

      {photo && (
        <button type="button" onClick={() => setPhoto(null)} className="fixed inset-0 z-[70] grid place-items-center bg-black/85 p-6" aria-label="Fechar foto">
          <Image src={photo} alt="Foto da avaliação" width={1000} height={1000} unoptimized className="max-h-[85vh] w-auto border-4 border-white object-contain" />
        </button>
      )}
    </section>
  );
}
