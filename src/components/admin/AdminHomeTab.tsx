"use client";

import { InterestBadge } from "@/components/shop/InterestBadge";
import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, ImagePlus, Pencil, Plus, Trash2, X } from "lucide-react";
import { apiFetch } from "@/lib/apiClient";
import { slugify } from "@/lib/shop/format";
import { refreshStorefront } from "@/lib/shop/refreshStorefront";
import {
  createCategory,
  createSlide,
  deleteCategory,
  deleteSlide,
  listHomeCategories,
  listSlides,
  updateCategory,
  updateSlide,
  uploadCategoryImage,
  uploadSlideImage,
  type HomeCategoryAdmin,
  type HomeSlideAdmin,
  type SlideInput,
  type SlideTheme,
} from "@/lib/backend/adminHome";
import { AdminButton, Empty, LoadError, Loading, Panel, PanelTitle, inputClass } from "./ui";
import { useAdminData } from "./useAdminData";
import { useAdminTask, type TaskControls } from "./AdminTask";

/** Último passo de toda ação: limpar o cache da vitrine pra home mudar na hora */
async function publish(t: TaskControls) {
  t.step("Atualizando a vitrine");
  await refreshStorefront();
}

/**
 * Aba "Home" - o que aparece na página inicial:
 * 1. Categorias (cards de "Nossas Categorias"): foto, nome, frase, ordem e
 *    se aparece na home.
 * 2. Carrossel ("Em alta na Plasma"): slides com foto, título, frase, link
 *    e cor. Sem nenhum slide ativo, a home mostra os produtos do catálogo.
 * Tudo vale na hora - salvar limpa o cache da vitrine.
 */
export function AdminHomeTab() {
  return (
    <div className="flex flex-col gap-8">
      <CategoriesSection />
      <SlidesSection />
    </div>
  );
}

// ===========================================================================
// Categorias
// ===========================================================================

function CategoriesSection() {
  const { data, error, reload, token } = useAdminData(() => listHomeCategories());
  const task = useAdminTask();
  const [newLabel, setNewLabel] = useState("");

  if (error) return <LoadError error={error} feature="As categorias" />;
  if (!data) return <Loading />;

  /** Toda ação passa pela janela de progresso (passos + % + erro do backend) */
  async function run(title: string, stepLabel: string, action: (t: TaskControls) => Promise<unknown>, ok: string) {
    const done = await task.run(
      title,
      async (t) => {
        t.plan(2);
        t.step(stepLabel);
        await action(t);
        await publish(t);
        return true;
      },
      { success: ok },
    );
    if (done) reload();
    return done;
  }

  async function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (!token || j < 0 || j >= data!.length) return;
    // renumera tudo (1..n) com a troca - ordem estável mesmo se havia empate
    const order = data!.map((c) => c.id);
    [order[i], order[j]] = [order[j], order[i]];
    await run("Reordenando categorias", "Salvando a nova ordem", () => Promise.all(order.map((id, idx) => updateCategory(token, id, { sortOrder: idx + 1 }))), "Ordem atualizada.");
  }

  return (
    <Panel>
      <PanelTitle>Categorias da home</PanelTitle>
      <p className="border-b border-black/10 px-5 py-2 text-xs text-zinc-500">
        Cada categoria vira um card em &quot;Nossas Categorias&quot;. Só aparece na home quem tem foto e está visível. A ordem aqui é a ordem da home.
      </p>
      {data.length === 0 ? (
        <Empty>Nenhuma categoria ainda.</Empty>
      ) : (
        <ul>
          {data.map((category, i) => (
            <CategoryRow
              key={category.id}
              category={category}
              first={i === 0}
              last={i === data.length - 1}
              onMove={(dir) => move(i, dir)}
              onSave={(patch) =>
                run(
                  `Salvando ${category.label}`,
                  "showOnHome" in patch
                    ? patch.showOnHome
                      ? "Colocando na home"
                      : "Tirando da home"
                    : "badgeLabel" in patch
                      ? patch.badgeLabel
                        ? `Ligando o selo "${patch.badgeLabel}"`
                        : "Tirando o selo"
                      : "Salvando nome e frase",
                  () => updateCategory(token!, category.id, patch),
                  `"${patch.label ?? category.label}" salva.`,
                )
              }
              onUpload={(file) =>
                run(
                  `Foto de ${category.label}`,
                  `Enviando ${file.name} (${(file.size / 1024 / 1024).toFixed(1)} MB)`,
                  (t) => uploadCategoryImage(token!, category.id, file, t.progress),
                  "Foto atualizada - já está na home.",
                )
              }
              onDelete={() =>
                window.confirm(`Apagar a categoria "${category.label}"? (só dá se ela não tiver produtos)`) &&
                run(`Apagando ${category.label}`, "Apagando categoria", () => deleteCategory(token!, category.id), "Categoria apagada.")
              }
            />
          ))}
        </ul>
      )}
      <form
        className="flex flex-wrap items-center gap-3 border-t-2 border-black bg-brand-gray px-5 py-4"
        onSubmit={(e) => {
          e.preventDefault();
          const label = newLabel.trim();
          if (!label || !token) return;
          run("Nova categoria", `Criando "${label}"`, () => createCategory(token, { id: slugify(label), label, showOnHome: false }), `"${label}" criada - coloque uma foto e deixe visível.`).then(
            (ok) => ok && setNewLabel(""),
          );
        }}
      >
        <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="Nova categoria (ex.: Bonés)" className={clsx(inputClass, "max-w-xs")} aria-label="Nome da nova categoria" />
        {newLabel.trim() && <span className="text-xs text-zinc-500">endereço: /categorias/{slugify(newLabel)}</span>}
        <AdminButton type="submit" disabled={!newLabel.trim() || task.busy}>
          <Plus className="size-4" /> Criar categoria
        </AdminButton>
      </form>
    </Panel>
  );
}

function CategoryRow({
  category,
  first,
  last,
  onMove,
  onSave,
  onUpload,
  onDelete,
}: {
  category: HomeCategoryAdmin;
  first: boolean;
  last: boolean;
  onMove: (dir: -1 | 1) => void;
  onSave: (patch: Partial<HomeCategoryAdmin>) => void;
  onUpload: (file: File) => void;
  onDelete: () => void;
}) {
  const [label, setLabel] = useState(category.label);
  const [description, setDescription] = useState(category.description ?? "");
  const [badge, setBadge] = useState(category.badgeLabel ?? "Em breve");
  const fileRef = useRef<HTMLInputElement>(null);
  const dirty = label.trim() !== category.label || description.trim() !== (category.description ?? "");
  const badgeOn = !!category.badgeLabel;
  const onHome = category.showOnHome && !!category.imageUrl;

  return (
    <li className="grid grid-cols-[auto_1fr] gap-4 border-b border-black/10 px-5 py-4 last:border-b-0 md:grid-cols-[auto_auto_1fr_auto]">
      <div className="flex flex-col justify-center gap-1">
        <button type="button" disabled={first} onClick={() => onMove(-1)} aria-label={`Subir ${category.label}`} className="p-1 hover:text-brand-plasma disabled:opacity-20">
          <ArrowUp className="size-4" />
        </button>
        <button type="button" disabled={last} onClick={() => onMove(1)} aria-label={`Descer ${category.label}`} className="p-1 hover:text-brand-plasma disabled:opacity-20">
          <ArrowDown className="size-4" />
        </button>
      </div>

      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="group relative size-24 shrink-0 overflow-hidden border-2 border-black bg-brand-gray bg-texture"
        aria-label={`Trocar foto de ${category.label}`}
        title="Trocar foto"
      >
        {category.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- miniatura do painel
          <img src={category.imageUrl} alt="" className="size-full object-contain p-1.5" />
        ) : (
          <span className="flex size-full flex-col items-center justify-center gap-1 text-[10px] font-bold uppercase text-zinc-500">
            <ImagePlus className="size-5" /> Sem foto
          </span>
        )}
        <span className="absolute inset-0 hidden items-center justify-center bg-black/60 text-xs font-bold text-white group-hover:flex">Trocar</span>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUpload(file);
            e.target.value = "";
          }}
        />
      </button>

      <div className="col-span-2 flex min-w-0 flex-col gap-2 md:col-span-1">
        <div className="flex flex-wrap items-center gap-2">
          <input value={label} onChange={(e) => setLabel(e.target.value)} className={clsx(inputClass, "max-w-xs font-bold")} aria-label="Nome da categoria" />
          <span className="text-xs text-zinc-500">/categorias/{category.id}</span>
        </div>
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value.slice(0, 300))}
          placeholder="Frase curta embaixo do nome (opcional)"
          className={inputClass}
          aria-label={`Frase de ${category.label}`}
        />
        <span className={clsx("text-xs font-bold", onHome ? "text-emerald-700" : "text-zinc-500")}>
          {onHome ? "● Aparece na home" : !category.imageUrl ? "○ Fora da home - falta foto" : "○ Fora da home (oculta)"}
        </span>
        {/* Selo de pré-lançamento: chama o cliente pra demonstrar interesse */}
        <div className="flex flex-wrap items-center gap-2 border-t border-dashed border-black/20 pt-2">
          <label className="flex items-center gap-2 text-sm font-bold">
            <input
              type="checkbox"
              checked={badgeOn}
              onChange={(e) => onSave({ badgeLabel: e.target.checked ? badge.trim() || "Em breve" : null })}
              className="size-4 accent-brand-plasma"
              aria-label={`Selo de interesse em ${category.label}`}
            />
            Selo de interesse
          </label>
          <input
            value={badge}
            onChange={(e) => setBadge(e.target.value.slice(0, 40))}
            onBlur={() => badgeOn && badge.trim() && badge.trim() !== category.badgeLabel && onSave({ badgeLabel: badge.trim() })}
            placeholder="Em breve"
            className={clsx(inputClass, "h-9 max-w-[11rem] py-1 text-sm")}
            aria-label={`Texto do selo de ${category.label}`}
          />
          <span className="text-xs text-zinc-500">{badgeOn ? "● No card da home (com \"Tenho interesse\")" : "○ Desligado"}</span>
        </div>
      </div>

      <div className="col-span-2 flex flex-wrap items-start justify-end gap-2 md:col-span-1 md:flex-col md:items-end">
        <AdminButton disabled={!dirty || !label.trim()} onClick={() => onSave({ label: label.trim(), description: description.trim() || null })}>
          Salvar
        </AdminButton>
        <AdminButton tone="light" onClick={() => onSave({ showOnHome: !category.showOnHome })} title={category.showOnHome ? "Tirar da home" : "Mostrar na home"}>
          {category.showOnHome ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          {category.showOnHome ? "Ocultar" : "Mostrar"}
        </AdminButton>
        <AdminButton tone="light" onClick={onDelete} aria-label={`Apagar ${category.label}`}>
          <Trash2 className="size-4" />
        </AdminButton>
      </div>
    </li>
  );
}

// ===========================================================================
// Carrossel
// ===========================================================================

const THEMES: { id: SlideTheme; label: string; swatch: string }[] = [
  { id: "Orange", label: "Laranja", swatch: "#ff7347" },
  { id: "Blue", label: "Azul", swatch: "#4876ff" },
  { id: "Navy", label: "Marinho", swatch: "#2e3192" },
  { id: "Pink", label: "Rosa", swatch: "#f7d0e9" },
  { id: "Lime", label: "Limão", swatch: "#d9f154" },
];

function SlidesSection() {
  const { data, error, reload, token } = useAdminData(listSlides);
  const task = useAdminTask();
  const [editing, setEditing] = useState<HomeSlideAdmin | "new" | null>(null);

  if (error) return <LoadError error={error} feature="O carrossel" />;
  if (!data) return <Loading />;
  const active = data.filter((s) => s.isActive).length;

  async function run(title: string, stepLabel: string, action: () => Promise<unknown>, ok: string) {
    const done = await task.run(
      title,
      async (t) => {
        t.plan(2);
        t.step(stepLabel);
        await action();
        await publish(t);
        return true;
      },
      { success: ok },
    );
    if (done) reload();
  }

  async function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (!token || j < 0 || j >= data!.length) return;
    const order = data!.map((s) => s.id);
    [order[i], order[j]] = [order[j], order[i]];
    await run("Reordenando o carrossel", "Salvando a nova ordem", () => Promise.all(order.map((id, idx) => updateSlide(token, id, { sortOrder: idx + 1 }))), "Ordem atualizada.");
  }

  return (
    <Panel>
      <PanelTitle
        action={
          <AdminButton tone="red" onClick={() => setEditing("new")}>
            <Plus className="size-4" /> Novo slide
          </AdminButton>
        }
      >
        Carrossel da home ({active} {active === 1 ? "ativo" : "ativos"})
      </PanelTitle>
      <p className="border-b border-black/10 px-5 py-2 text-xs text-zinc-500">
        Fica entre &quot;Nossas Categorias&quot; e a seção azul. {active === 0 && <strong>Sem slide ativo, a home mostra automaticamente os produtos do catálogo.</strong>}
      </p>
      {editing && token && (
        <SlideForm
          token={token}
          slide={editing === "new" ? null : editing}
          onCancel={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}

      {data.length === 0 ? (
        <Empty>Nenhum slide ainda - crie o primeiro com uma foto e uma frase curta.</Empty>
      ) : (
        <ul>
          {data.map((slide, i) => (
            <li key={slide.id} className={clsx("flex flex-wrap items-center gap-4 border-b border-black/10 px-5 py-3 last:border-b-0", !slide.isActive && "opacity-55")}>
              <div className="flex flex-col">
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Subir ${slide.title}`} className="p-0.5 hover:text-brand-plasma disabled:opacity-20">
                  <ArrowUp className="size-4" />
                </button>
                <button type="button" disabled={i === data.length - 1} onClick={() => move(i, 1)} aria-label={`Descer ${slide.title}`} className="p-0.5 hover:text-brand-plasma disabled:opacity-20">
                  <ArrowDown className="size-4" />
                </button>
              </div>
              <div className="flex h-16 w-28 shrink-0 overflow-hidden border-2 border-black">
                {/* eslint-disable-next-line @next/next/no-img-element -- miniatura do painel */}
                <img src={slide.imageUrl} alt="" className="h-full w-3/5 bg-brand-gray object-contain" />
                <span className="w-2/5" style={{ background: THEMES.find((t) => t.id === slide.theme)?.swatch }} />
              </div>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{slide.title}</span>
                <span className="block truncate text-xs text-zinc-500">
                  {slide.linkUrl ?? "sem link"} {slide.description ? `· ${slide.description}` : ""}
                </span>
              </span>
              <span className={clsx("text-xs font-bold", slide.isActive ? "text-emerald-700" : "text-zinc-500")}>{slide.isActive ? "● No ar" : "○ Rascunho"}</span>
              <div className="flex gap-2">
                <AdminButton
                  tone="light"
                  onClick={() =>
                    run(
                      slide.isActive ? "Tirando do ar" : "Pondo no ar",
                      `"${slide.title}"`,
                      () => updateSlide(token!, slide.id, { isActive: !slide.isActive }),
                      slide.isActive ? "Slide tirado do ar." : "Slide no ar.",
                    )
                  }
                >
                  {slide.isActive ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  {slide.isActive ? "Tirar do ar" : "Pôr no ar"}
                </AdminButton>
                <AdminButton tone="light" onClick={() => setEditing(slide)} aria-label={`Editar ${slide.title}`}>
                  <Pencil className="size-4" />
                </AdminButton>
                <AdminButton tone="light" onClick={() => window.confirm(`Apagar o slide "${slide.title}"?`) && run("Apagando slide", `"${slide.title}"`, () => deleteSlide(token!, slide.id), "Slide apagado.")} aria-label={`Apagar ${slide.title}`}>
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

type LinkKind = "none" | "product" | "category" | "custom";

function SlideForm({ token, slide, onCancel, onSaved }: { token: string; slide: HomeSlideAdmin | null; onCancel: () => void; onSaved: () => void }) {
  const task = useAdminTask();
  const [title, setTitle] = useState(slide?.title ?? "");
  const [description, setDescription] = useState(slide?.description ?? "");
  const [imageUrl, setImageUrl] = useState(slide?.imageUrl ?? "");
  const [linkUrl, setLinkUrl] = useState(slide?.linkUrl ?? "");
  const [buttonLabel, setButtonLabel] = useState(slide?.buttonLabel ?? "");
  const [theme, setTheme] = useState<SlideTheme>(slide?.theme ?? "Orange");
  const [isActive, setIsActive] = useState(slide?.isActive ?? true);
  const [badgeOn, setBadgeOn] = useState(!!slide?.badgeLabel);
  const [badge, setBadge] = useState(slide?.badgeLabel ?? "Em breve");
  const [error, setError] = useState<string | null>(null);
  const [products, setProducts] = useState<{ slug: string; title: string; coverImage: string | null }[]>([]);
  const [categories, setCategories] = useState<HomeCategoryAdmin[]>([]);
  const initialKind: LinkKind = !slide?.linkUrl ? "none" : slide.linkUrl.startsWith("/produtos/") ? "product" : slide.linkUrl.startsWith("/categorias/") ? "category" : "custom";
  const [linkKind, setLinkKind] = useState<LinkKind>(initialKind);

  useEffect(() => {
    apiFetch<{ items: { slug: string; title: string; coverImage: string | null }[] }>("/products?perPage=100")
      .then((r) => setProducts(r.items))
      .catch(() => {});
    listHomeCategories().then(setCategories).catch(() => {});
  }, []);

  async function onFile(file: File) {
    setError(null);
    const url = await task.run(
      "Foto do slide",
      async (t) => {
        t.step(`Enviando ${file.name} (${(file.size / 1024 / 1024).toFixed(1)} MB)`, { determinate: true });
        return uploadSlideImage(token, file, t.progress);
      },
      { success: "Foto enviada - confira na prévia." },
    );
    if (url) setImageUrl(url);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!imageUrl) return setError("Coloque uma foto no slide.");
    if (!title.trim()) return setError("Dê um título ao slide.");
    const link = linkKind === "none" ? null : linkUrl.trim() || null;
    if (link && !/^(\/(?!\/)|https:\/\/)/.test(link)) return setError("O link precisa começar com / (página da loja) ou https://.");
    const input: SlideInput = {
      title: title.trim(),
      description: description.trim() || null,
      imageUrl,
      linkUrl: link,
      buttonLabel: buttonLabel.trim() || null,
      theme,
      isActive,
      badgeLabel: badgeOn ? badge.trim() || "Em breve" : null,
    };
    setError(null);
    const ok = await task.run(
      slide ? "Salvando slide" : "Criando slide",
      async (t) => {
        t.plan(isActive || slide?.isActive ? 2 : 1);
        t.step(slide ? `Atualizando "${input.title}"` : `Criando "${input.title}"`);
        if (slide) await updateSlide(token, slide.id, input);
        else await createSlide(token, input);
        if (isActive || slide?.isActive) await publish(t);
        return true;
      },
      { success: slide ? "Slide atualizado - já está na home." : isActive ? "Slide criado - já está na home." : "Slide salvo como rascunho." },
    );
    if (ok) onSaved();
  }

  const swatch = THEMES.find((t) => t.id === theme)!;
  const darkPanel = theme === "Blue" || theme === "Navy";

  return (
    <form onSubmit={submit} className="grid gap-6 border-b-2 border-black bg-brand-gray p-5 lg:grid-cols-[1fr_22rem]">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h3 className="font-sans uppercase">{slide ? "Editar slide" : "Novo slide"}</h3>
          <button type="button" onClick={onCancel} aria-label="Fechar" className="p-1 hover:text-brand-plasma">
            <X className="size-5" />
          </button>
        </div>

        <label className="flex flex-col gap-1.5 text-xs font-bold uppercase">
          Foto
          <span className="flex flex-wrap items-center gap-3 font-normal normal-case">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={task.busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onFile(file);
                e.target.value = "";
              }}
              className="text-sm"
              aria-label="Foto do slide"
            />
          </span>
          <span className="font-normal normal-case text-zinc-500">
            Melhor: PNG ou WebP com fundo transparente (a peça aparece em cima do rabisco colorido). Mínimo 200 px; ideal 1200 px ou mais.
          </span>
        </label>
        {products.length > 0 && !imageUrl && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-zinc-500">ou use a foto de um produto:</span>
            {products
              .filter((p) => p.coverImage)
              .slice(0, 8)
              .map((p) => (
                <button key={p.slug} type="button" onClick={() => setImageUrl(p.coverImage!)} className="border border-black/30 px-2 py-1 hover:border-black">
                  {p.title}
                </button>
              ))}
          </div>
        )}

        <label className="flex flex-col gap-1.5 text-xs font-bold uppercase">
          Título <span className="font-normal normal-case text-zinc-500">({title.length}/80)</span>
          <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 80))} placeholder="Ex.: Drop Incline" className={inputClass} />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-bold uppercase">
          Descrição breve <span className="font-normal normal-case text-zinc-500">({description.length}/240)</span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value.slice(0, 240))} rows={3} placeholder="Uma ou duas frases - o que tem de especial." className={clsx(inputClass, "resize-y normal-case")} />
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-xs font-bold uppercase">Link do botão</legend>
          <div className="flex flex-wrap gap-2 text-sm">
            {(
              [
                ["none", "Sem botão"],
                ["product", "Um produto"],
                ["category", "Uma categoria"],
                ["custom", "Outro endereço"],
              ] as [LinkKind, string][]
            ).map(([kind, text]) => (
              <button
                key={kind}
                type="button"
                onClick={() => {
                  setLinkKind(kind);
                  if (kind === "none") setLinkUrl("");
                }}
                className={clsx("border-2 px-3 py-1", linkKind === kind ? "border-black bg-black text-white" : "border-black/30 hover:border-black")}
              >
                {text}
              </button>
            ))}
          </div>
          {linkKind === "product" && (
            <select value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} className={inputClass} aria-label="Produto do link">
              <option value="">Escolha o produto…</option>
              {products.map((p) => (
                <option key={p.slug} value={`/produtos/${p.slug}`}>
                  {p.title}
                </option>
              ))}
            </select>
          )}
          {linkKind === "category" && (
            <select value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} className={inputClass} aria-label="Categoria do link">
              <option value="">Escolha a categoria…</option>
              {categories.map((c) => (
                <option key={c.id} value={`/categorias/${c.id}`}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
          {linkKind === "custom" && <input value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="/sobre ou https://instagram.com/..." className={inputClass} aria-label="Endereço do link" />}
          {linkKind !== "none" && (
            <input value={buttonLabel} onChange={(e) => setButtonLabel(e.target.value.slice(0, 30))} placeholder='Texto do botão (padrão: "Ver agora")' className={inputClass} aria-label="Texto do botão" />
          )}
        </fieldset>

        <fieldset>
          <legend className="mb-1.5 text-xs font-bold uppercase">Cor do painel</legend>
          <div className="flex flex-wrap gap-2">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                aria-pressed={theme === t.id}
                className={clsx("flex items-center gap-2 border-2 px-2.5 py-1 text-sm", theme === t.id ? "border-black bg-white shadow-[3px_3px_0_#000]" : "border-transparent hover:border-black/30")}
              >
                <span className="size-4 border border-black" style={{ background: t.swatch }} /> {t.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" checked={badgeOn} onChange={(e) => setBadgeOn(e.target.checked)} className="size-4 accent-brand-plasma" />
            Selo de interesse (pré-lançamento)
          </label>
          {badgeOn && (
            <input value={badge} onChange={(e) => setBadge(e.target.value.slice(0, 40))} placeholder="Em breve" className={clsx(inputClass, "max-w-[12rem]")} aria-label="Texto do selo" />
          )}
        </fieldset>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="size-4 accent-brand-plasma" />
          No ar (desmarcado = rascunho, não aparece na home)
        </label>

        {error && (
          <p className="text-sm font-bold text-brand-plasma" role="alert">
            {error}
          </p>
        )}
        <div className="flex gap-3">
          <AdminButton type="submit" tone="red" disabled={task.busy}>
            {slide ? "Salvar slide" : "Criar slide"}
          </AdminButton>
          <AdminButton tone="light" onClick={onCancel}>
            Cancelar
          </AdminButton>
        </div>
      </div>

      {/* prévia - mesma composição do carrossel da home */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-bold uppercase">Prévia</span>
        <div className="overflow-hidden border-4 border-black shadow-[6px_6px_0_#DD3726]">
          <div className="relative flex aspect-[4/3] items-center justify-center bg-white bg-texture">
            {badgeOn && <InterestBadge label={badge || "Em breve"} size="sm" className="absolute left-3 top-3" />}
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- prévia
              <img src={imageUrl} alt="" className="size-full object-contain p-[7%]" />
            ) : (
              <span className="text-xs text-zinc-400">sem foto</span>
            )}
          </div>
          <div className={clsx("flex flex-col gap-2 border-t-4 border-black p-4", darkPanel ? "text-white" : "text-black")} style={{ background: swatch.swatch }}>
            <span className={clsx("self-start px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest", darkPanel ? "bg-white text-black" : "bg-black text-white")}>Destaque</span>
            <strong className="font-sans uppercase leading-none ~text-xl/2xl">{title || "Título do slide"}</strong>
            {description && <span className="text-xs opacity-80">{description}</span>}
            {linkKind !== "none" && linkUrl && <span className="mt-1 self-start bg-black px-3 py-1.5 text-xs font-bold text-white">{buttonLabel || "Ver agora"} →</span>}
          </div>
        </div>
      </div>
    </form>
  );
}
