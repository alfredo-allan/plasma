"use client";

import clsx from "clsx";
import { useRef, useState, type FormEvent } from "react";
import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import {
  createProduct,
  updateProduct,
  uploadProductImage,
  type AdminCategory,
  type AdminProductDetail,
  type AdminProductPayload,
} from "@/lib/backend/adminProducts";
import type { ColorVariant } from "@/lib/backend/types";
import { slugify } from "@/lib/shop/format";
import { useAuth } from "@/lib/hooks/useAuth";
import { AdminButton, inputClass } from "./ui";
import { refreshStorefront } from "@/lib/shop/refreshStorefront";
import { RichTextEditor } from "./RichTextEditor";
import { SIZE_CHART_PRESETS, SizeChartEditor, toDraft, toPayload, type SizeChartDraftRow } from "./SizeChartEditor";
import { useAdminTask } from "./AdminTask";

/** linhas sugeridas num produto novo (só o nome; o valor fica pra preencher) */
const SPECS_TEMPLATE = ["Composição", "Gramatura", "Modelagem", "Gola", "Estampa", "Cuidados"];

const SIZE_PRESETS: Record<string, string[]> = {
  Letras: ["P", "M", "G", "GG"],
  Numeração: ["38", "40", "42", "44", "46"],
};

type Props = {
  categories: AdminCategory[];
  product?: AdminProductDetail;
  onSaved: () => void;
  onCancel: () => void;
};

/**
 * Cadastro/edição de produto (`POST/PATCH /admin/products`).
 *
 * Fotos: o Flask só aceita upload pra um produto que JÁ existe
 * (`POST /admin/products/<id>/images`), então no cadastro o produto é
 * criado primeiro e as fotos são enviadas logo em seguida, no mesmo clique.
 * Cada cor tem a sua foto (a da vitrine e do carrinho); a galeria guarda
 * fotos extras (costas, detalhe, modelo).
 */
export function ProductForm({ categories, product, onSaved, onCancel }: Props) {
  const { token } = useAuth();
  const editing = Boolean(product);

  const [title, setTitle] = useState(product?.title ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(editing);
  const [price, setPrice] = useState(product ? String(product.price).replace(".", ",") : "");
  const [category, setCategory] = useState(product?.category ?? categories[0]?.id ?? "camisetas");
  const [description, setDescription] = useState(product?.description ?? "");
  // Especificações técnicas (aba "Especificações técnicas" da PDP)
  const [specs, setSpecs] = useState<{ label: string; value: string }[]>(
    product?.specs?.length ? product.specs : SPECS_TEMPLATE.map((label) => ({ label, value: "" })),
  );
  const [styleCode, setStyleCode] = useState(product?.styleCode ?? "");
  const [sizes, setSizes] = useState<string[]>(product?.sizes ?? SIZE_PRESETS.Letras);
  const [sizeDraft, setSizeDraft] = useState("");
  const [availability, setAvailability] = useState(product?.availability ?? "in_stock");
  const [isNew, setIsNew] = useState(product?.isNew ?? true);
  const [stock, setStock] = useState(String(product?.stock ?? 0));
  // frete - peso da PEÇA (sem embalagem) por tamanho + padrão; a embalagem
  // (saco, cartão, adesivos) é uma só da loja, em Integrações
  const [weight, setWeight] = useState(String(product?.weightGrams ?? 300));
  const [sizeWeights, setSizeWeights] = useState<Record<string, string>>(
    Object.fromEntries(Object.entries(product?.sizeWeights ?? {}).map(([k, v]) => [k, String(v)])),
  );
  const [pkgH, setPkgH] = useState(String(product?.packageHeightCm ?? 3));
  const [colors, setColors] = useState<ColorVariant[]>(product?.colors ?? [{ name: "Preto", hex: "#111111", imageUrl: "" }]);
  // Estoque por COR + TAMANHO: índice da cor -> tamanho -> "3". Indexado
  // pela posição da cor (não pelo nome) pra renomear a cor não zerar nada;
  // o nome só entra na hora de salvar.
  const [matrix, setMatrix] = useState<Record<number, Record<string, string>>>(() =>
    Object.fromEntries(
      (product?.colors ?? []).map((c, i) => [
        i,
        Object.fromEntries(Object.entries(product?.stockMatrix?.[c.name] ?? {}).map(([k, v]) => [k, String(v)])),
      ]),
    ),
  );
  const usesSizeStock = sizes.length > 0;
  const qtyAt = (ci: number, size: string) => Math.max(0, Number(matrix[ci]?.[size]) || 0);
  const setQty = (ci: number, size: string, value: string) =>
    setMatrix((m) => ({ ...m, [ci]: { ...m[ci], [size]: value.replace(/\D/g, "").slice(0, 5) } }));
  const rowTotal = (ci: number) => sizes.reduce((sum, size) => sum + qtyAt(ci, size), 0);
  const colTotal = (size: string) => colors.reduce((sum, _c, ci) => sum + qtyAt(ci, size), 0);
  const sizeStockTotal = colors.reduce((sum, _c, ci) => sum + rowTotal(ci), 0);
  const stockMatrixPayload = () =>
    Object.fromEntries(colors.map((c, ci) => [c.name.trim(), Object.fromEntries(sizes.map((size) => [size, qtyAt(ci, size)]))]));
  // Produto novo em Camisetas já nasce com a tabela oversized (dá pra
  // editar ou remover); edição mantém o que está no banco.
  const [chartRows, setChartRows] = useState<SizeChartDraftRow[]>(() =>
    product
      ? toDraft(product.sizeChart)
      : category === "camisetas"
        ? SIZE_CHART_PRESETS["Camiseta oversized"].map((r) => ({ ...r, values: { ...r.values } }))
        : [],
  );

  /**
   * Renomear um tamanho (ex.: o "P" do fornecedor que na verdade é "M")
   * levando junto o estoque de cada cor e as medidas - tirar e adicionar
   * de novo zeraria tudo.
   */
  function renameSize(from: string) {
    const to = window.prompt(`Renomear o tamanho "${from}" para:`, from)?.trim().toUpperCase();
    if (!to || to === from) return;
    if (sizes.includes(to)) {
      window.alert(`Já existe o tamanho "${to}". Renomeie ele antes (ex.: pra trocar P→M e M→G, faça primeiro M→G).`);
      return;
    }
    const swap = <T,>(obj: Record<string, T> | undefined) => {
      if (!obj || !(from in obj)) return obj;
      const { [from]: value, ...rest } = obj;
      return { ...rest, [to]: value } as Record<string, T>;
    };
    setSizes((l) => l.map((x) => (x === from ? to : x)));
    setMatrix((m) => Object.fromEntries(Object.entries(m).map(([k, row]) => [k, swap(row) ?? {}])));
    setChartRows((rows) => rows.map((row) => ({ ...row, values: swap(row.values) ?? {} })));
  }
  // cadastro antigo: estoque só no total ou só por tamanho, sem dividir por cor
  const legacy = product && !product.stockMatrix && product.stock > 0 ? product : null;
  const [gallery, setGallery] = useState<string[]>(
    (product?.specimenImages ?? []).filter((url) => !(product?.colors ?? []).some((c) => c.imageUrl === url)),
  );
  // arquivos escolhidos e ainda não enviados (cadastro novo)
  const [pendingColorFiles, setPendingColorFiles] = useState<Record<number, File>>({});
  const [pendingGallery, setPendingGallery] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const task = useAdminTask();
  // produto já criado numa tentativa anterior que falhou no meio (ex.: foto):
  // "Tentar de novo" continua dele, sem criar um segundo produto
  const createdId = useRef<string | null>(null);
  const uploadedColorUrls = useRef<Record<number, string>>({});
  const uploadedGalleryUrls = useRef<Record<number, string>>({});

  const setColor = (i: number, patch: Partial<ColorVariant>) =>
    setColors((list) => list.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));

  const sizeOf = (file: File) => `${(file.size / 1024 / 1024).toFixed(1)} MB`;

  async function onColorFile(i: number, file: File | undefined) {
    if (!file) return;
    if (product && token) {
      const url = await task.run(
        `Foto da cor ${colors[i]?.name || i + 1}`,
        (t) => {
          t.step(`Enviando ${file.name} (${sizeOf(file)})`, { determinate: true });
          return uploadProductImage(token, product.id, file, t.progress);
        },
        { success: "Foto enviada - salve o produto pra publicar." },
      );
      if (url) setColor(i, { imageUrl: url });
    } else {
      setPendingColorFiles((m) => ({ ...m, [i]: file }));
      setColor(i, { imageUrl: URL.createObjectURL(file) });
    }
  }

  async function onGalleryFiles(files: FileList | null) {
    if (!files?.length) return;
    if (product && token) {
      const list = [...files];
      const urls = await task.run(
        list.length === 1 ? "Foto da galeria" : `${list.length} fotos da galeria`,
        async (t) => {
          t.plan(list.length);
          const out: string[] = [];
          for (const [n, f] of list.entries()) {
            t.step(`Enviando foto ${n + 1} de ${list.length} - ${f.name} (${sizeOf(f)})`, { determinate: true });
            out.push(await uploadProductImage(token, product.id, f, t.progress));
          }
          return out;
        },
        { success: "Fotos enviadas - salve o produto pra publicar." },
      );
      if (urls) setGallery((g) => [...g, ...urls]);
    } else {
      setPendingGallery((g) => [...g, ...files]);
      setGallery((g) => [...g, ...[...files].map((f) => URL.createObjectURL(f))]);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    // "Em breve" pode ficar sem preço (vitrine mostra "Preço no lançamento")
    const priceNumber = availability === "coming_soon" && !price.trim() ? 0 : Number(price.replace(/\./g, "").replace(",", "."));
    if (!title.trim()) return setError("Dê um nome ao produto.");
    if (!slug.trim()) return setError("Defina o endereço (slug) do produto.");
    if (!Number.isFinite(priceNumber) || priceNumber < 0 || (priceNumber === 0 && availability !== "coming_soon"))
      return setError(availability === "coming_soon" ? "Preço inválido." : "Defina o preço pra colocar à venda (só 'Em breve' pode ficar sem preço).");
    if (colors.length === 0) return setError("Cadastre pelo menos uma cor.");
    if (colors.some((c) => !c.name.trim())) return setError("Toda cor precisa de um nome.");
    // o Flask exige `imageUrl` em cada cor - é a foto da vitrine/carrinho
    if (colors.some((c) => !c.imageUrl)) return setError("Toda cor precisa de uma foto (clique no quadradinho ao lado do nome).");

    const ship = [weight, pkgH].map((v) => Number(v));
    if (ship.some((n) => !Number.isFinite(n) || n <= 0) || ship[0] < 10) return setError("Confira o peso padrão e a espessura da peça (frete).");
    const sizeWeightPayload: Record<string, number> = {};
    for (const size of sizes) {
      const raw = (sizeWeights[size] ?? "").trim();
      if (!raw) continue;
      const grams = Number(raw);
      if (!Number.isFinite(grams) || grams < 10) return setError(`Peso do tamanho ${size}: mínimo 10 g.`);
      sizeWeightPayload[size] = grams;
    }

    setError(null);
    const base: AdminProductPayload = {
      slug: slug.trim(),
      title: title.trim(),
      price: Math.round(priceNumber * 100) / 100,
      category,
      description: description.trim() || null,
      styleCode: styleCode.trim() || null,
      specs: specs.map((r) => ({ label: r.label.trim(), value: r.value.trim() })).filter((r) => r.label && r.value),
      sizes,
      availability,
      isNew,
      sizeChart: toPayload(chartRows, sizes),
      weightGrams: ship[0],
      sizeWeights: sizeWeightPayload,
      packageHeightCm: ship[1],
    };
    const stockPayload = usesSizeStock ? { stockMatrix: stockMatrixPayload() } : { stock: Math.max(0, Number(stock) || 0) };

    const ok = await task.run(
      product ? `Salvando ${base.title}` : `Cadastrando ${base.title}`,
      async (t) => {
        if (product) {
          t.plan(2);
          t.step("Salvando dados, estoque e medidas");
          const colorImages = colors.map((c) => c.imageUrl).filter(Boolean);
          await updateProduct(token, product.id, {
            ...base,
            colors,
            specimenImages: [...colorImages, ...gallery],
            imageUrl: colorImages[0] ?? product.imageUrl ?? null,
            coverImage: colorImages[0] ?? product.coverImage ?? null,
            hoverImageUrl: gallery[0] ?? colorImages[1] ?? null,
            ...stockPayload,
          });
        } else {
          // 1) cria sem cores/fotos (o id é gerado pelo Flask), 2) envia as
          // fotos UMA A UMA (com %), 3) completa cores e galeria. Numa nova
          // tentativa, pula o que já deu certo.
          // criar + uma foto por cor + galeria + ligar fotos + vitrine
          t.plan(1 + colors.length + pendingGallery.length + 2);
          if (!createdId.current) {
            t.step("Criando o produto");
            createdId.current = await createProduct(token, { ...base, colors: [], ...stockPayload });
          }
          const id = createdId.current;
          const totalPhotos = colors.length + pendingGallery.length;
          let n = 0;
          const finalColors = [];
          for (const [i, c] of colors.entries()) {
            n += 1;
            if (!uploadedColorUrls.current[i]) {
              const file = pendingColorFiles[i];
              t.step(`Enviando foto ${n} de ${totalPhotos} - cor ${c.name} (${sizeOf(file)})`, { determinate: true });
              uploadedColorUrls.current[i] = await uploadProductImage(token, id, file, t.progress);
            }
            finalColors.push({ ...c, imageUrl: uploadedColorUrls.current[i] });
          }
          const galleryUrls: string[] = [];
          for (const [g, file] of pendingGallery.entries()) {
            n += 1;
            if (!uploadedGalleryUrls.current[g]) {
              t.step(`Enviando foto ${n} de ${totalPhotos} - galeria (${sizeOf(file)})`, { determinate: true });
              uploadedGalleryUrls.current[g] = await uploadProductImage(token, id, file, t.progress);
            }
            galleryUrls.push(uploadedGalleryUrls.current[g]);
          }
          t.step("Ligando as fotos às cores");
          const colorImages = finalColors.map((c) => c.imageUrl).filter(Boolean);
          await updateProduct(token, id, {
            colors: finalColors,
            specimenImages: [...colorImages, ...galleryUrls],
            imageUrl: colorImages[0] ?? null,
            coverImage: colorImages[0] ?? null,
            hoverImageUrl: galleryUrls[0] ?? colorImages[1] ?? null,
          });
        }
        t.step("Atualizando a vitrine");
        await refreshStorefront();
        return true;
      },
      { success: product ? "Produto salvo - já está na vitrine." : "Produto cadastrado - já está na vitrine." },
    );
    if (ok) {
      createdId.current = null;
      uploadedColorUrls.current = {};
      uploadedGalleryUrls.current = {};
      onSaved();
    }
  }

  const label = "flex flex-col gap-1.5 text-xs font-bold uppercase tracking-wide";

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6 p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>
          Nome
          <input
            className={inputClass}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
            maxLength={200}
          />
        </label>
        <label className={label}>
          Endereço na loja (slug)
          <input
            className={inputClass}
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(slugify(e.target.value));
            }}
          />
          <span className="font-normal normal-case text-zinc-500">/produtos/{slug || "…"}</span>
        </label>
        <label className={label}>
          Preço (R$)
          <input
            className={inputClass}
            value={price === "0" ? "" : price}
            onChange={(e) => setPrice(e.target.value)}
            inputMode="decimal"
            placeholder={availability === "coming_soon" ? "vazio = Preço no lançamento" : "139,90"}
          />
        </label>
        <label className={label}>
          Categoria
          <select
            className={inputClass}
            value={category}
            onChange={(e) => {
              const next = e.target.value;
              setCategory(next);
              // produto novo trocando pra/de Camisetas: põe/tira a tabela pronta (só se ninguém mexeu nela)
              if (!product) {
                const preset = SIZE_CHART_PRESETS["Camiseta oversized"];
                const untouched = JSON.stringify(chartRows) === JSON.stringify(preset);
                if (next === "camisetas" && chartRows.length === 0) setChartRows(preset.map((r) => ({ ...r, values: { ...r.values } })));
                else if (next !== "camisetas" && untouched) setChartRows([]);
              }
            }}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        {usesSizeStock ? (
          <div className={label}>
            Estoque total
            <p className={clsx(inputClass, "flex items-center justify-between bg-brand-gray")} aria-live="polite">
              <span>{sizeStockTotal} {sizeStockTotal === 1 ? "peça" : "peças"}</span>
              <span className="text-xs font-normal normal-case text-zinc-500">soma da grade cor × tamanho ↓</span>
            </p>
          </div>
        ) : (
          <label className={label}>
            Estoque (unidades)
            <input className={inputClass} value={stock} onChange={(e) => setStock(e.target.value.replace(/\D/g, ""))} inputMode="numeric" />
          </label>
        )}
        <label className={label}>
          Código interno (opcional)
          <input className={inputClass} value={styleCode} onChange={(e) => setStyleCode(e.target.value)} maxLength={40} placeholder="PLS-CT01-001" />
        </label>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-xs font-bold uppercase tracking-wide">Frete - peso da peça (sem embalagem)</legend>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {sizes.map((size) => (
            <label key={size} className={label}>
              {size} (g)
              <input
                className={inputClass}
                value={sizeWeights[size] ?? ""}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "");
                  setSizeWeights((w) => ({ ...w, [size]: v }));
                }}
                inputMode="numeric"
                placeholder={weight || "300"}
              />
            </label>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className={label}>
            Peso padrão (g)
            <input className={inputClass} value={weight} onChange={(e) => setWeight(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="300" />
          </label>
          <label className={label}>
            Dobrada (cm)
            <input className={inputClass} value={pkgH} onChange={(e) => setPkgH(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="3" />
          </label>
        </div>
        <p className="text-xs text-zinc-500">
          Pese só a peça (ex.: M 280 g, G 300 g). Tamanho em branco usa o peso padrão. A embalagem (saco, cartão, adesivos) é somada uma vez
          por saco no frete - configure em Integrações. &quot;Dobrada&quot; = espessura da peça dobrada: define quantas cabem num saco.
        </p>
      </fieldset>

      <div className={label}>
        Descrição
        <RichTextEditor value={description} onChange={setDescription} />
      </div>

      <fieldset className="flex flex-col gap-2" data-testid="specs-editor">
        <legend className="mb-1.5 text-xs font-bold uppercase tracking-wide">Especificações técnicas</legend>
        <p className="text-xs text-zinc-500">Aparece na aba &quot;Especificações técnicas&quot; do produto. Linha sem valor não é publicada.</p>
        {specs.map((row, i) => (
          <div key={i} className="flex gap-2">
            <input
              className={clsx(inputClass, "w-36 shrink-0 sm:w-48")}
              value={row.label}
              maxLength={40}
              placeholder="Ex.: Composição"
              aria-label={`Nome da especificação ${i + 1}`}
              onChange={(e) => setSpecs((cur) => cur.map((r, j) => (j === i ? { ...r, label: e.target.value } : r)))}
            />
            <input
              className={clsx(inputClass, "min-w-0 flex-1")}
              value={row.value}
              maxLength={120}
              placeholder="Valor"
              aria-label={`Valor da especificação ${i + 1}`}
              onChange={(e) => setSpecs((cur) => cur.map((r, j) => (j === i ? { ...r, value: e.target.value } : r)))}
            />
            <button
              type="button"
              aria-label="Remover linha"
              onClick={() => setSpecs((cur) => cur.filter((_, j) => j !== i))}
              className="shrink-0 border-2 border-black px-2 hover:bg-brand-plasma hover:text-white"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
        {specs.length < 20 && (
          <button
            type="button"
            onClick={() => setSpecs((cur) => [...cur, { label: "", value: "" }])}
            className="flex w-fit items-center gap-1.5 text-xs font-bold underline underline-offset-4 hover:text-brand-plasma"
          >
            <Plus className="size-3.5" /> Adicionar linha
          </button>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-xs font-bold uppercase tracking-wide">Tamanhos</legend>
        <div className="flex flex-wrap items-center gap-2">
          {sizes.map((s) => (
            <span key={s} className="inline-flex items-center gap-1 border-2 border-black bg-white px-2 py-1 text-sm">
              <button
                type="button"
                onClick={() => renameSize(s)}
                title="Clique pra renomear (o estoque e as medidas vão junto)"
                className="font-bold underline decoration-dotted underline-offset-4 hover:text-brand-plasma"
              >
                {s}
              </button>
              <button type="button" onClick={() => setSizes((l) => l.filter((x) => x !== s))} aria-label={`Remover ${s}`}>
                <X className="size-3.5" />
              </button>
            </span>
          ))}
          <input
            className={clsx(inputClass, "w-24")}
            value={sizeDraft}
            onChange={(e) => setSizeDraft(e.target.value.toUpperCase())}
            onKeyDown={(e) => {
              if (e.key === "Enter" && sizeDraft.trim()) {
                e.preventDefault();
                setSizes((l) => (l.includes(sizeDraft.trim()) ? l : [...l, sizeDraft.trim()]));
                setSizeDraft("");
              }
            }}
            placeholder="+ tam."
            aria-label="Novo tamanho (Enter pra adicionar)"
          />
          {Object.entries(SIZE_PRESETS).map(([name, preset]) => (
            <button key={name} type="button" onClick={() => setSizes(preset)} className="text-xs underline">
              usar {name.toLowerCase()}
            </button>
          ))}
        </div>
        <p className="text-xs font-normal normal-case tracking-normal text-zinc-500">Clique no tamanho pra renomear - estoque e medidas vão junto.</p>
      </fieldset>

      <SizeChartEditor sizes={sizes} rows={chartRows} onChange={setChartRows} />

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1.5 text-xs font-bold uppercase tracking-wide">Cores (cada uma com a sua foto)</legend>
        <p className="-mt-1 text-xs text-zinc-500">
          Marque &quot;Listar esta cor na grade principal&quot; pra cor aparecer como um card próprio na vitrine (ex.: Incline - Preto e Incline - Off-white lado a lado). Desmarcado, ela fica só no seletor dentro do produto.
        </p>
        {colors.map((c, i) => (
          <div key={i} className="flex flex-wrap items-center gap-3 border-2 border-black bg-white p-3">
            <label className="relative grid size-16 cursor-pointer place-items-center overflow-hidden border-2 border-dashed border-black/40 bg-brand-gray hover:border-black">
              {c.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- prévia local/servidor
                <img src={c.imageUrl} alt="" className="size-full object-contain" />
              ) : (
                <ImagePlus className="size-5 text-zinc-500" />
              )}
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => onColorFile(i, e.target.files?.[0])} aria-label={`Foto da cor ${c.name}`} />
            </label>
            <input className={clsx(inputClass, "w-40")} value={c.name} onChange={(e) => setColor(i, { name: e.target.value })} placeholder="Nome da cor" />
            <input type="color" value={c.hex} onChange={(e) => setColor(i, { hex: e.target.value })} className="size-10 cursor-pointer border-2 border-black" aria-label="Cor do swatch" />
            <label
              className="flex cursor-pointer items-center gap-2 text-sm font-normal normal-case tracking-normal"
              title="Ligado: esta cor ganha um card próprio na vitrine e abre o produto já nela"
            >
              <input
                type="checkbox"
                checked={!!c.listSeparately}
                onChange={(e) => setColor(i, { listSeparately: e.target.checked })}
                className="size-4 accent-brand-plasma"
              />
              Listar esta cor na grade principal
            </label>
            <button
              type="button"
              onClick={() => {
                setColors((l) => l.filter((_, idx) => idx !== i));
                // a grade de estoque também é indexada pela posição da cor
                setMatrix((m) => {
                  const next: Record<number, Record<string, string>> = {};
                  Object.entries(m).forEach(([k, row]) => {
                    const idx = Number(k);
                    if (idx < i) next[idx] = row;
                    else if (idx > i) next[idx - 1] = row;
                  });
                  return next;
                });
                // arquivos pendentes são indexados pela posição da cor: reindexa
                setPendingColorFiles((m) => {
                  const next: Record<number, File> = {};
                  Object.entries(m).forEach(([k, f]) => {
                    const idx = Number(k);
                    if (idx < i) next[idx] = f;
                    else if (idx > i) next[idx - 1] = f;
                  });
                  return next;
                });
              }} className="ml-auto text-zinc-500 hover:text-brand-plasma" aria-label={`Remover cor ${c.name}`}>
              <Trash2 className="size-5" />
            </button>
          </div>
        ))}
        <button type="button" onClick={() => setColors((l) => [...l, { name: "", hex: "#ffffff", imageUrl: "" }])} className="inline-flex items-center gap-1.5 self-start text-sm underline">
          <Plus className="size-4" /> Adicionar cor
        </button>
      </fieldset>

      {usesSizeStock && colors.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-xs font-bold uppercase tracking-wide">Estoque por cor e tamanho (peças)</legend>
          <div className="overflow-x-auto">
            <table className="border-2 border-black bg-white text-sm">
              <thead>
                <tr className="bg-black text-white">
                  <th className="px-3 py-2 text-left text-xs uppercase">Cor</th>
                  {sizes.map((size) => (
                    <th key={size} className="min-w-16 px-2 py-2 text-center">
                      {size}
                    </th>
                  ))}
                  <th className="bg-brand-plasma px-3 py-2 text-center text-xs uppercase">Total</th>
                </tr>
              </thead>
              <tbody>
                {colors.map((c, ci) => (
                  <tr key={ci} className="border-b border-black/15">
                    <th scope="row" className="whitespace-nowrap px-3 py-1.5 text-left font-bold normal-case tracking-normal">
                      <span className="flex items-center gap-2">
                        <span className="size-4 shrink-0 border border-black" style={{ background: c.hex }} />
                        {c.name || `Cor ${ci + 1}`}
                      </span>
                    </th>
                    {sizes.map((size) => (
                      <td key={size} className="p-1">
                        <input
                          value={matrix[ci]?.[size] ?? ""}
                          onChange={(e) => setQty(ci, size, e.target.value)}
                          inputMode="numeric"
                          placeholder="0"
                          aria-label={`Peças ${c.name || `cor ${ci + 1}`} tamanho ${size}`}
                          className={clsx(
                            "w-14 border-2 px-1 py-1.5 text-center font-bold outline-none focus:border-brand-plasma",
                            qtyAt(ci, size) === 0 ? "border-dashed border-black/30 text-zinc-400" : "border-black",
                          )}
                        />
                      </td>
                    ))}
                    <td className="bg-brand-gray px-3 text-center font-bold">{rowTotal(ci)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-brand-gray font-bold">
                  <td className="px-3 py-1.5 text-xs uppercase">Total</td>
                  {sizes.map((size) => (
                    <td key={size} className="text-center">
                      {colTotal(size)}
                    </td>
                  ))}
                  <td className="bg-brand-plasma px-3 text-center text-white">{sizeStockTotal}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="text-xs font-normal normal-case tracking-normal text-zinc-500">
            Combinação com 0 peças aparece riscada na loja só naquela cor (ex.: P preto esgotado não trava o P off-white). Tirou uma cor ou um
            tamanho, o estoque dele some junto.
          </p>
          {legacy && (
            <p className="text-xs font-bold normal-case tracking-normal text-brand-plasma">
              Este produto tinha {legacy.stock} {legacy.stock === 1 ? "peça" : "peças"} sem divisão por cor
              {legacy.sizeStock ? ` (${sizes.filter((s) => legacy.sizeStock![s] !== undefined).map((s) => `${s} ${legacy.sizeStock![s]}`).join(" · ")})` : ""} -
              distribua na grade acima e salve.
            </p>
          )}
        </fieldset>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-xs font-bold uppercase tracking-wide">Galeria extra (costas, detalhe, modelo)</legend>
        <div className="flex flex-wrap gap-3">
          {gallery.map((url, i) => (
            <div key={url} className="relative size-20 border-2 border-black bg-brand-gray">
              {/* eslint-disable-next-line @next/next/no-img-element -- prévia */}
              <img src={url} alt="" className="size-full object-contain" />
              <button
                type="button"
                onClick={() => {
                  setGallery((g) => g.filter((_, idx) => idx !== i));
                  setPendingGallery((g) => g.filter((_, idx) => idx !== i - (gallery.length - pendingGallery.length)));
                }}
                className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full border-2 border-black bg-white"
                aria-label="Remover foto"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
          <label className="grid size-20 cursor-pointer place-items-center border-2 border-dashed border-black/40 hover:border-black">
            <ImagePlus className="size-5 text-zinc-500" />
            <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => onGalleryFiles(e.target.files)} aria-label="Adicionar fotos à galeria" />
          </label>
        </div>
      </fieldset>

      <div className="flex flex-wrap gap-6 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={availability === "in_stock"} onChange={(e) => setAvailability(e.target.checked ? "in_stock" : "coming_soon")} className="size-4 accent-[#DD3726]" />
          À venda (desmarcado = &quot;em breve&quot;)
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={isNew} onChange={(e) => setIsNew(e.target.checked)} className="size-4 accent-[#DD3726]" />
          Lançamento
        </label>
      </div>

      {error && <p className="border-2 border-brand-plasma bg-brand-plasma/10 p-3 text-sm">{error}</p>}

      <div className="flex gap-3">
        <AdminButton type="submit" tone="red" disabled={task.busy}>
          {editing ? "Salvar produto" : "Cadastrar produto"}
        </AdminButton>
        <AdminButton tone="light" onClick={onCancel}>
          Cancelar
        </AdminButton>
      </div>
    </form>
  );
}
