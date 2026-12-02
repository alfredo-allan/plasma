"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { apiFetch } from "@/lib/apiClient";
import { useFavorites } from "@/lib/shop/favorites";
import { mapProduct, type FlaskProduct } from "@/lib/shop/flask";
import { MOCK_PRODUCTS } from "@/lib/shop/mock-data";
import type { Product } from "@/lib/shop/types";
import { ProductGrid } from "@/components/shop/ProductGrid";
import { ShopButton } from "@/components/shop/ShopButton";
import { isBackendMissing } from "./BackendRequired";

/**
 * `/favoritos` - funciona logado (lista vem da conta, via `FavoritesSync`)
 * ou como visitante (LocalStorage). Os dados dos produtos vêm do catálogo
 * do Flask (`GET /products`), ou do mock quando o backend não está no ar.
 */
export function FavoritesView() {
  const { favoriteIds, hydrated } = useFavorites();
  const [catalog, setCatalog] = useState<Product[] | null>(null);

  useEffect(() => {
    apiFetch<{ items: FlaskProduct[] }>("/products?perPage=100")
      .then((data) => setCatalog(data.items.map(mapProduct)))
      .catch((err) => setCatalog(isBackendMissing(err) ? MOCK_PRODUCTS : []));
  }, []);

  const products = catalog?.filter((p) => favoriteIds.includes(p.id)) ?? [];

  return (
    <div>
      <h1 className="mb-6 font-sans uppercase ~text-2xl/4xl">Favoritos</h1>
      {!hydrated || catalog === null ? (
        <div className="h-64 animate-pulse bg-black/5" aria-busy="true" />
      ) : products.length === 0 ? (
        <div className="flex flex-col items-center gap-4 border-2 border-black bg-brand-gray px-6 py-14 text-center">
          <Heart className="size-10" strokeWidth={1.5} />
          <p>Nada por aqui ainda - toque no coração dos produtos pra guardar.</p>
          <Link href="/categorias/camisetas">
            <ShopButton>Ver camisetas</ShopButton>
          </Link>
        </div>
      ) : (
        <ProductGrid products={products} />
      )}
    </div>
  );
}
