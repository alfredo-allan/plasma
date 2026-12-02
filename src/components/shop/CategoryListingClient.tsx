"use client";

import clsx from "clsx";
import { useMemo, useState } from "react";
import { ActiveFilters, Category, FilterGroup, Product, SortOption } from "@/lib/shop/types";
import { applyFiltersAndSort } from "@/lib/shop/api";
import { CategoryToolbar } from "./CategoryToolbar";
import { FiltersPanel } from "./FiltersPanel";
import { ProductGrid } from "./ProductGrid";
import { expandColorCards } from "@/lib/shop/colorCards";
import { Drawer } from "./Drawer";
import { SortOptionsList } from "./SortDropdown";
import { ShopButton } from "./ShopButton";

type Props = {
  category: Category;
  initialProducts: Product[];
  filterGroups: FilterGroup[];
  /** Frase embaixo do título (página /produtos, editável no painel) */
  subtitle?: string;
  /**
   * Abas de categoria (página /produtos, que lista a loja toda). Usa o
   * filtro "categoria" que o `applyFiltersAndSort` já entende.
   */
  categoryChips?: { slug: string; label: string }[];
};

type OpenDrawer = "filters" | "sort" | null;

/**
 * Orquestra a página de listagem por categoria (PLP): estado dos filtros
 * ativos, ordenação escolhida e qual drawer mobile está aberto. Os dados
 * iniciais (`initialProducts`, `filterGroups`) já chegam prontos do server
 * component da rota - ver `app/(with-header)/categorias/[categoria]/page.tsx`.
 */
export function CategoryListingClient({ category, initialProducts, filterGroups, subtitle, categoryChips }: Props) {
  const [activeFilters, setActiveFilters] = useState<ActiveFilters>({});
  const [sort, setSort] = useState<SortOption>("relevance");
  const [openDrawer, setOpenDrawer] = useState<OpenDrawer>(null);

  // filtra/ordena por PRODUTO e só depois abre um card por cor marcada no
  // painel (o filtro de cor também decide quais desses cards aparecem)
  const products = useMemo(
    () => expandColorCards(applyFiltersAndSort(initialProducts, activeFilters, sort), activeFilters.cor ?? []),
    [initialProducts, activeFilters, sort]
  );

  function toggleFilter(groupId: string, optionId: string) {
    setActiveFilters((prev) => {
      const current = prev[groupId] ?? [];
      const next = current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : [...current, optionId];
      return { ...prev, [groupId]: next };
    });
  }

  function clearFilters() {
    setActiveFilters({});
  }

  async function handleShare() {
    if (typeof window === "undefined") return;
    const url = window.location.href;

    if (navigator.share) {
      try {
        await navigator.share({ title: category.pluralName, url });
      } catch {
        // usuário cancelou o share nativo - sem problema
      }
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
    }
  }

  return (
    <div className="~pb-16/24">
      <CategoryToolbar
        category={category}
        total={products.length}
        sort={sort}
        onSortChange={setSort}
        onOpenFilters={() => setOpenDrawer("filters")}
        onOpenSort={() => setOpenDrawer("sort")}
        onShare={handleShare}
      />

      {subtitle && <p className="-mt-3 ~mb-5/6 max-w-2xl text-zinc-600">{subtitle}</p>}

      {categoryChips && categoryChips.length > 0 && (
        <CategoryChips
          chips={categoryChips}
          products={initialProducts}
          selected={activeFilters.categoria?.[0] ?? null}
          onSelect={(slug) => setActiveFilters((prev) => ({ ...prev, categoria: slug ? [slug] : [] }))}
        />
      )}

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[240px,1fr]">
        <aside className="hidden lg:block">
          <FiltersPanel
            groups={filterGroups}
            active={activeFilters}
            onToggle={toggleFilter}
            onClear={clearFilters}
          />
        </aside>

        <ProductGrid products={products} />
      </div>

      <Drawer
        open={openDrawer === "filters"}
        onClose={() => setOpenDrawer(null)}
        title="Filtros"
        footer={
          <ShopButton onClick={() => setOpenDrawer(null)} className="w-full" size="md">
            Ver {products.length} resultado{products.length === 1 ? "" : "s"}
          </ShopButton>
        }
      >
        <FiltersPanel
          groups={filterGroups}
          active={activeFilters}
          onToggle={toggleFilter}
          onClear={clearFilters}
        />
      </Drawer>

      <Drawer open={openDrawer === "sort"} onClose={() => setOpenDrawer(null)} title="Ordenar por">
        <SortOptionsList
          value={sort}
          onChange={(value) => {
            setSort(value);
            setOpenDrawer(null);
          }}
        />
      </Drawer>
    </div>
  );
}

/** Abas "Todas / Camisetas / Bermudas..." - pílulas no estilo da marca, com contagem; rolam de lado no celular */
function CategoryChips({
  chips,
  products,
  selected,
  onSelect,
}: {
  chips: { slug: string; label: string }[];
  products: Product[];
  selected: string | null;
  onSelect: (slug: string | null) => void;
}) {
  const count = (slug: string) => products.filter((p) => p.category === slug).length;
  const items = [{ slug: null as string | null, label: "Todas", n: products.length }, ...chips.map((c) => ({ ...c, n: count(c.slug) }))].filter(
    (c) => c.slug === null || c.n > 0,
  );
  return (
    <div className="-mx-6 ~mb-6/8 overflow-x-auto px-6 [scrollbar-width:none]" role="tablist" aria-label="Categorias">
      <div className="flex w-max gap-2.5 pb-2">
        {items.map((c) => {
          const active = selected === c.slug;
          return (
            <button
              key={c.slug ?? "todas"}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(c.slug)}
              className={clsx(
                "flex h-11 items-center gap-2 whitespace-nowrap border-2 border-black px-4 font-mono text-sm uppercase tracking-wide transition-all active:translate-y-px",
                active ? "bg-black text-white shadow-[3px_3px_0_0_#DD3726]" : "bg-white text-black hover:bg-brand-pink/60",
              )}
            >
              {c.label}
              <span className={clsx("text-xs", active ? "text-white/70" : "text-zinc-500")}>{c.n}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
