import { Product } from "@/lib/shop/types";
import { ProductCard } from "./ProductCard";

export function ProductGrid({ products }: { products: Product[] }) {
  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-24 text-center text-zinc-500">
        <p className="font-sans text-lg uppercase">Nenhum produto encontrado</p>
        <p className="text-sm">Tente ajustar ou limpar os filtros.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-3 lg:gap-x-8">
      {products.map((product) => (
        <ProductCard key={`${product.id}:${product.gridColor?.slug ?? ""}`} product={product} />
      ))}
    </div>
  );
}
