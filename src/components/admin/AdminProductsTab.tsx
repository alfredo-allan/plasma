"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/apiClient";
import {
  deleteProduct,
  getAdminProductDetail,
  listCategories,
  type AdminCategory,
  type AdminProductDetail,
} from "@/lib/backend/adminProducts";
import type { FlaskProduct } from "@/lib/shop/flask";
import { AdminButton, Empty, LoadError, Loading, Panel, PanelTitle, money } from "./ui";
import { ProductForm } from "./ProductForm";
import { useAdminData } from "./useAdminData";
import { refreshStorefront } from "@/lib/shop/refreshStorefront";
import { useAdminTask } from "./AdminTask";

async function load() {
  const [categories, products] = await Promise.all([
    listCategories(),
    apiFetch<{ items: FlaskProduct[] }>("/products?perPage=100").then((d) => d.items),
  ]);
  return { categories, products };
}

/** Aba "Produtos" - catálogo + cadastro/edição/remoção */
export function AdminProductsTab() {
  const { data, error, reload, token } = useAdminData(load);
  const [editing, setEditing] = useState<AdminProductDetail | "new" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const task = useAdminTask();

  if (error) return <LoadError error={error} feature="O catálogo" />;
  if (!data) return <Loading />;
  const categories: AdminCategory[] = data.categories;
  const categoryLabel = (id: string) => categories.find((c) => c.id === id)?.label ?? id;

  async function openEdit(slug: string) {
    setMessage(null);
    setEditing(await getAdminProductDetail(slug));
  }

  async function remove(p: FlaskProduct) {
    if (!token || !window.confirm(`Remover "${p.title}" da loja? Isso não tem volta.`)) return;
    const ok = await task.run(
      `Removendo ${p.title}`,
      async (t) => {
        t.plan(2);
        t.step("Apagando o produto");
        await deleteProduct(token, p.id);
        t.step("Atualizando a vitrine");
        await refreshStorefront();
        return true;
      },
      { success: `"${p.title}" removido.` },
    );
    if (ok) reload();
  }

  if (editing) {
    return (
      <Panel>
        <PanelTitle>{editing === "new" ? "Novo produto" : `Editar: ${editing.title}`}</PanelTitle>
        <ProductForm
          categories={categories}
          product={editing === "new" ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSaved={() => {
            setMessage(editing === "new" ? "Produto cadastrado - já está na vitrine." : "Produto atualizado.");
            setEditing(null);
            reload();
          }}
        />
      </Panel>
    );
  }

  return (
    <Panel>
      <PanelTitle
        action={
          <AdminButton tone="red" onClick={() => setEditing("new")}>
            <Plus className="size-4" /> Novo produto
          </AdminButton>
        }
      >
        Produtos ({data.products.length})
      </PanelTitle>
      {message && <p className="border-b-2 border-black bg-lime-100 px-5 py-2 text-sm">{message}</p>}
      {data.products.length === 0 ? (
        <Empty>Nenhum produto cadastrado ainda.</Empty>
      ) : (
        <ul>
          {data.products.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-4 border-b border-black/10 px-5 py-3 text-sm last:border-b-0">
              <div className="size-14 shrink-0 border-2 border-black bg-brand-gray">
                {p.coverImage && (
                  // eslint-disable-next-line @next/next/no-img-element -- miniatura do painel
                  <img src={p.coverImage} alt="" className="size-full object-contain" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{p.title}</p>
                <p className="text-xs text-zinc-500">
                  {categoryLabel(p.category)} · {p.colors.map((c) => c.name).join(", ") || "sem cores"} · {p.sizes.join("/")}
                </p>
              </div>
              <span>{money(p.price)}</span>
              <span className={p.stock <= 5 ? "font-bold text-brand-plasma" : ""} title="Peças em estoque">
                {p.stockMatrix
                  ? p.colors
                      .filter((c) => p.stockMatrix![c.name])
                      .map(
                        (c) =>
                          `${c.name}: ${p.sizes
                            .filter((size) => size in p.stockMatrix![c.name])
                            .map((size) => `${size} ${p.stockMatrix![c.name][size]}`)
                            .join(" · ")}`,
                      )
                      .join(" | ")
                  : p.sizeStock
                  ? // na ordem dos tamanhos (o JSON do Flask vem com as chaves em ordem alfabética)
                    p.sizes
                      .filter((size) => size in p.sizeStock!)
                      .map((size) => `${size} ${p.sizeStock![size]}`)
                      .join(" · ")
                  : `${p.stock} un.`}
              </span>
              <span className="text-xs">{p.availability === "in_stock" ? "À venda" : "Em breve"}</span>
              <div className="flex gap-2">
                <AdminButton tone="light" onClick={() => openEdit(p.slug)} aria-label={`Editar ${p.title}`}>
                  <Pencil className="size-4" />
                </AdminButton>
                <AdminButton tone="light" onClick={() => remove(p)} aria-label={`Remover ${p.title}`}>
                  <Trash2 className="size-4" />
                </AdminButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
