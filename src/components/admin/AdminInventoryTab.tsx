"use client";

import clsx from "clsx";
import { useState } from "react";
import { getInventory, setStockFor, LOW_STOCK_THRESHOLD, type InventoryItem } from "@/lib/backend/inventory";
import { ApiError } from "@/lib/apiClient";
import { useAuth } from "@/lib/hooks/useAuth";
import { Empty, LoadError, Loading, Panel, PanelTitle } from "./ui";
import { useAdminData } from "./useAdminData";
import { refreshStorefront } from "@/lib/shop/refreshStorefront";

/** Aba "Estoque" - `GET /admin/inventory`, ajuste por produto */
export function AdminInventoryTab() {
  const { data, error, reload } = useAdminData(getInventory);
  if (error) return <LoadError error={error} feature="O estoque" />;
  if (!data) return <Loading />;
  const low = data.filter((i) => i.quantity <= LOW_STOCK_THRESHOLD).length;

  return (
    <Panel>
      <PanelTitle action={low > 0 ? <span className="text-sm font-bold text-brand-plasma">{low} com estoque baixo</span> : undefined}>
        Estoque
      </PanelTitle>
      <p className="border-b border-black/10 px-5 py-2 text-xs text-zinc-500">
        Peças por cor e tamanho - digite e saia do campo (ou Enter) pra salvar; o total é a soma. Quando um produto zerado volta a ter
        estoque, quem pediu &quot;avise-me&quot; recebe e-mail automaticamente.
      </p>
      {data.length === 0 ? <Empty>Nenhum produto ainda.</Empty> : <ul>{data.map((item) => <Row key={item.productId} item={item} onSaved={reload} />)}</ul>}
    </Panel>
  );
}

function Row({ item, onSaved }: { item: InventoryItem; onSaved: () => void }) {
  const low = item.quantity <= LOW_STOCK_THRESHOLD;
  // Produto com tamanhos: um campo por tamanho (o total é a soma, calculada
  // no backend). Sem tamanhos: o campo único de sempre.
  const sizes = item.sizes.length ? item.sizes : null;

  return (
    <li className={clsx("flex flex-wrap items-center gap-4 border-b border-black/10 px-5 py-3 text-sm last:border-b-0", low && "bg-amber-50")}>
      <div className="size-12 shrink-0 border-2 border-black bg-brand-gray">
        {item.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- miniatura do painel
          <img src={item.imageUrl} alt="" className="size-full object-contain" />
        )}
      </div>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{item.title}</span>
        <span className="text-xs text-zinc-500">
          Total: <strong className={clsx(low && "text-brand-plasma")}>{item.quantity}</strong>
          {low && " · baixo"}
        </span>
      </span>
      <div className="flex flex-col items-end gap-1.5">
        {sizes && item.colors.length > 0 && (item.stockMatrix || item.quantity === 0) ? (
          // grade cor x tamanho: uma linha por cor
          item.colors.map((color) => (
            <div key={color.name} className="flex flex-wrap items-center justify-end gap-2">
              <span className="flex min-w-24 items-center justify-end gap-1.5 text-xs font-bold">
                {color.name}
                <span className="size-3.5 shrink-0 border border-black" style={{ background: color.hex }} />
              </span>
              {sizes.map((size) => (
                <StockInput
                  key={size}
                  item={item}
                  size={size}
                  color={color.name}
                  current={item.stockMatrix?.[color.name]?.[size] ?? 0}
                  onSaved={onSaved}
                />
              ))}
            </div>
          ))
        ) : sizes && item.sizeStock ? (
          // cadastro antigo, só por tamanho - a divisão por cor é feita no formulário do produto
          <div className="flex flex-wrap items-center justify-end gap-2">
            {sizes.map((size) => (
              <StockInput key={size} item={item} size={size} current={item.sizeStock?.[size] ?? 0} onSaved={onSaved} />
            ))}
          </div>
        ) : sizes && item.colors.length > 0 ? (
          <p className="max-w-xs text-right text-xs text-brand-plasma">
            {item.quantity} peças sem divisão por cor/tamanho - abra o produto em <em>Produtos</em> e distribua na grade.
          </p>
        ) : (
          <StockInput item={item} current={item.quantity} onSaved={onSaved} />
        )}
      </div>
    </li>
  );
}

function StockInput({
  item,
  size,
  color,
  current,
  onSaved,
}: {
  item: InventoryItem;
  size?: string;
  color?: string;
  current: number;
  onSaved: () => void;
}) {
  const { token } = useAuth();
  const [value, setValue] = useState(String(current));
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const changed = Number(value) !== current;

  async function save() {
    if (!token || !changed) return;
    setState("saving");
    try {
      await setStockFor(token, item.productId, Number(value) || 0, size, color);
      await refreshStorefront();
      setState("saved");
      onSaved();
    } catch (err) {
      setState("error");
      console.error(err instanceof ApiError ? err.message : err);
    }
  }

  return (
    <span
      className={clsx(
        "inline-flex items-stretch border-2 bg-white",
        state === "error" ? "border-brand-plasma" : state === "saved" ? "border-emerald-600" : "border-black",
        current === 0 && "border-dashed",
      )}
    >
      {size && <span className="flex min-w-9 items-center justify-center bg-black px-2 text-xs font-bold text-white">{size}</span>}
      <input
        value={value}
        onChange={(e) => {
          setValue(e.target.value.replace(/\D/g, "").slice(0, 5));
          setState("idle");
        }}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
        inputMode="numeric"
        aria-label={
          size ? `Peças ${color ? `${color} ` : ""}tamanho ${size} de ${item.title}` : `Quantidade de ${item.title}`
        }
        className="w-14 px-2 py-1.5 text-center font-bold outline-none focus:bg-brand-gray"
      />
      {state === "saving" && <span className="flex items-center pr-1.5 text-xs">…</span>}
    </span>
  );
}
