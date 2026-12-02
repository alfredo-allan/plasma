"use client";

import clsx from "clsx";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, Star } from "lucide-react";
import { apiFetch, resolveMediaUrl } from "@/lib/apiClient";
import { getProductsPageAdmin, saveProductsPage } from "@/lib/backend/adminProductsPage";
import type { ProductsPageSettings } from "@/lib/shop/api";
import type { FlaskProduct } from "@/lib/shop/flask";
import { refreshStorefront } from "@/lib/shop/refreshStorefront";
import { AdminButton, Empty, LoadError, Loading, Panel, PanelTitle, inputClass } from "./ui";
import { useAdminData } from "./useAdminData";
import { useAdminTask } from "./AdminTask";

async function load(token: string) {
  const [page, products] = await Promise.all([
    getProductsPageAdmin(token),
    apiFetch<{ items: FlaskProduct[] }>("/products?perPage=100").then((d) => d.items),
  ]);
  return { page, products };
}

/**
 * Aba "Pág. Produtos" - a página /produtos (a loja inteira):
 * - título e frase do topo;
 * - DESTAQUES: aparecem primeiro, na ordem escolhida aqui (setas);
 * - OCULTOS: somem da página (continuam na categoria e no link direto);
 * - mostrar ou não as peças "Em breve".
 * Produto novo entra sozinho na página - não precisa vir aqui.
 */
export function AdminProductsPageTab() {
  const { data, error, reload, token } = useAdminData(load);
  const task = useAdminTask();
  const [draft, setDraft] = useState<ProductsPageSettings | null>(null);

  useEffect(() => {
    if (data) setDraft(data.page);
  }, [data]);

  const dirty = useMemo(() => !!data && !!draft && JSON.stringify(data.page) !== JSON.stringify(draft), [data, draft]);

  if (error) return <LoadError error={error} feature="A página Produtos" />;
  if (!data || !draft) return <Loading />;

  const byId = new Map(data.products.map((p) => [p.id, p]));
  const featured = draft.featuredIds.filter((id) => byId.has(id));
  const others = data.products.filter((p) => !featured.includes(p.id));
  const hidden = new Set(draft.hiddenIds);
  const visibleCount = data.products.filter(
    (p) => !hidden.has(p.id) && (draft.showComingSoon || p.availability !== "coming_soon"),
  ).length;

  const set = (patch: Partial<ProductsPageSettings>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  function toggleFeatured(id: string) {
    if (featured.includes(id)) set({ featuredIds: featured.filter((f) => f !== id) });
    else set({ featuredIds: [...featured, id], hiddenIds: draft!.hiddenIds.filter((h) => h !== id) });
  }
  function toggleHidden(id: string) {
    if (hidden.has(id)) set({ hiddenIds: draft!.hiddenIds.filter((h) => h !== id) });
    else set({ hiddenIds: [...draft!.hiddenIds, id], featuredIds: featured.filter((f) => f !== id) });
  }
  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= featured.length) return;
    const next = [...featured];
    [next[i], next[j]] = [next[j], next[i]];
    set({ featuredIds: next });
  }

  async function save() {
    if (!token || !draft) return;
    const done = await task.run(
      "Salvando a página Produtos",
      async (t) => {
        t.plan(2);
        t.step("Salvando título, destaques e ocultos");
        await saveProductsPage(token, { ...draft, featuredIds: featured });
        t.step("Atualizando a vitrine");
        await refreshStorefront();
        return true;
      },
      { success: "Página Produtos atualizada." },
    );
    if (done) reload();
  }

  function Row({ p, index }: { p: FlaskProduct; index?: number }) {
    const isFeatured = index !== undefined;
    const isHidden = hidden.has(p.id);
    const comingSoonHidden = !draft!.showComingSoon && p.availability === "coming_soon";
    const img = p.coverImage ?? p.imageUrl ?? p.colors?.[0]?.imageUrl;
    return (
      <li className={clsx("flex items-center gap-3 border-b border-black/10 px-4 py-2.5 last:border-b-0", (isHidden || comingSoonHidden) && "opacity-50")}>
        {isFeatured && (
          <span className="flex flex-col">
            <button type="button" onClick={() => move(index!, -1)} disabled={index === 0} aria-label={`Subir ${p.title}`} className="disabled:opacity-25">
              <ArrowUp className="size-4" />
            </button>
            <button type="button" onClick={() => move(index!, 1)} disabled={index === featured.length - 1} aria-label={`Descer ${p.title}`} className="disabled:opacity-25">
              <ArrowDown className="size-4" />
            </button>
          </span>
        )}
        {isFeatured && <span className="w-5 text-center font-sans text-sm">{index! + 1}</span>}
        <span className="relative size-12 shrink-0 border border-black/10 bg-zinc-50">
          {/* eslint-disable-next-line @next/next/no-img-element -- miniatura do painel */}
          {img && <img src={resolveMediaUrl(img) ?? img} alt="" className="size-full object-contain" />}
        </span>
        <span className="min-w-0 flex-1 text-sm">
          <strong className="block truncate">{p.title}</strong>
          <span className="text-xs text-zinc-500">
            {p.category}
            {p.availability === "coming_soon" && " · Em breve"}
            {isHidden && " · oculto"}
            {comingSoonHidden && !isHidden && " · oculto (Em breve desligado)"}
          </span>
        </span>
        <button
          type="button"
          onClick={() => toggleFeatured(p.id)}
          aria-pressed={isFeatured}
          className={clsx("flex h-9 items-center gap-1 border-2 border-black px-2 text-xs font-bold", isFeatured ? "bg-brand-plasma text-white" : "bg-white")}
        >
          <Star className={clsx("size-4", isFeatured && "fill-current")} /> <span className="hidden sm:inline">Destaque</span>
        </button>
        <button
          type="button"
          onClick={() => toggleHidden(p.id)}
          aria-pressed={!isHidden}
          aria-label={isHidden ? `Mostrar ${p.title}` : `Ocultar ${p.title}`}
          className="flex h-9 items-center gap-1 border-2 border-black bg-white px-2 text-xs font-bold"
        >
          {isHidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />} <span className="hidden sm:inline">{isHidden ? "Oculto" : "Visível"}</span>
        </button>
      </li>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Panel>
        <PanelTitle
          action={
            <Link href="/produtos" target="_blank" className="flex items-center gap-1 text-sm font-bold underline">
              Ver página <ExternalLink className="size-4" />
            </Link>
          }
        >
          Página Produtos
        </PanelTitle>
        <div className="flex flex-col gap-4 p-5">
          <p className="text-xs text-zinc-500">
            A página <strong>/produtos</strong> mostra a loja inteira, com abas por categoria. Produto novo entra sozinho; aqui você escolhe o que vem
            primeiro e o que fica de fora. Hoje: <strong>{visibleCount}</strong> de {data.products.length} produtos aparecem.
          </p>
          <label className="flex flex-col gap-1 text-sm font-bold">
            Título
            <input className={inputClass} value={draft.title} maxLength={80} onChange={(e) => set({ title: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-bold">
            Frase embaixo do título
            <textarea className={clsx(inputClass, "min-h-[4.5rem]")} value={draft.subtitle} maxLength={240} onChange={(e) => set({ subtitle: e.target.value })} />
          </label>
          <label className="flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" checked={draft.showComingSoon} onChange={(e) => set({ showComingSoon: e.target.checked })} className="size-4 accent-brand-plasma" />
            Mostrar as peças &quot;Em breve&quot; (pré-lançamento) na página
          </label>
          <div className="flex items-center gap-3">
            <AdminButton onClick={save} disabled={!dirty || !draft.title.trim()}>
              Salvar página
            </AdminButton>
            {dirty && (
              <button type="button" className="text-sm underline" onClick={() => setDraft(data.page)}>
                Desfazer alterações
              </button>
            )}
          </div>
        </div>
      </Panel>

      <Panel>
        <PanelTitle>Destaques (aparecem primeiro, nessa ordem)</PanelTitle>
        {featured.length === 0 ? (
          <Empty>Nenhum destaque - a página mostra do mais novo pro mais antigo. Clique na ★ de um produto abaixo.</Empty>
        ) : (
          <ul>
            {featured.map((id, i) => (
              <Row key={id} p={byId.get(id)!} index={i} />
            ))}
          </ul>
        )}
      </Panel>

      <Panel>
        <PanelTitle>Demais produtos</PanelTitle>
        {others.length === 0 ? (
          <Empty>Todos os produtos estão nos destaques.</Empty>
        ) : (
          <ul>
            {others.map((p) => (
              <Row key={p.id} p={p} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
