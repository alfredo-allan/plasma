"use client";

import { Plus, Ruler, Trash2 } from "lucide-react";

/** Linha em edição: valores como texto (o campo aceita "79,5") */
export interface SizeChartDraftRow {
  label: string;
  unit: string;
  values: Record<string, string>;
}

/**
 * Tabelas prontas. "Oversized" = tabela do fornecedor da camiseta de
 * algodão oversized (cm), com todos os tamanhos - ao aplicar, o produto usa
 * só os tamanhos que ele tem.
 */
export const SIZE_CHART_PRESETS: Record<string, SizeChartDraftRow[]> = {
  "Camiseta oversized": [
    { label: "Comprimento", unit: "cm", values: { P: "77", M: "79", G: "81", GG: "83", EXG: "83" } },
    { label: "Largura", unit: "cm", values: { P: "61", M: "63", G: "65", GG: "67", EXG: "69" } },
  ],
};

export function toDraft(chart: { label: string; unit?: string; values: Record<string, number> }[] | null | undefined): SizeChartDraftRow[] {
  return (chart ?? []).map((r) => ({
    label: r.label,
    unit: r.unit || "cm",
    values: Object.fromEntries(Object.entries(r.values).map(([k, v]) => [k, String(v).replace(".", ",")])),
  }));
}

/** Pro payload: só tamanhos do produto, números válidos; tabela vazia = null */
export function toPayload(rows: SizeChartDraftRow[], sizes: string[]) {
  const out = rows
    .filter((r) => r.label.trim())
    .map((r) => ({
      label: r.label.trim(),
      unit: r.unit.trim() || "cm",
      values: Object.fromEntries(
        sizes
          .map((s) => [s, Number((r.values[s] ?? "").replace(",", "."))] as const)
          .filter(([, v]) => Number.isFinite(v) && v > 0),
      ),
    }))
    .filter((r) => Object.keys(r.values).length > 0);
  return out.length ? out : null;
}

interface Props {
  sizes: string[];
  rows: SizeChartDraftRow[];
  onChange: (rows: SizeChartDraftRow[]) => void;
}

/** Tabela de medidas do produto (fica no banco, aparece na PDP) */
export function SizeChartEditor({ sizes, rows, onChange }: Props) {
  const update = (i: number, patch: Partial<SizeChartDraftRow>) => onChange(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  return (
    <fieldset className="flex flex-col gap-2 font-normal normal-case tracking-normal">
      <legend className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide">
        <Ruler className="size-4" /> Tabela de medidas (cm)
      </legend>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        {Object.entries(SIZE_CHART_PRESETS).map(([name, preset]) => (
          <button
            key={name}
            type="button"
            className="underline"
            onClick={() => {
              if (rows.some((r) => Object.values(r.values).some(Boolean)) && !window.confirm(`Substituir a tabela atual pela "${name}"?`)) return;
              onChange(preset.map((r) => ({ ...r, values: { ...r.values } })));
            }}
          >
            usar tabela &quot;{name}&quot;
          </button>
        ))}
        {rows.length > 0 && (
          <button type="button" className="text-zinc-500 underline" onClick={() => window.confirm("Remover a tabela de medidas?") && onChange([])}>
            remover tabela
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="text-xs text-zinc-500">
          Sem tabela - o link &quot;Tabela de medidas&quot; não aparece na página do produto. Use a tabela pronta acima ou adicione as medidas.
        </p>
      ) : sizes.length === 0 ? (
        <p className="text-xs text-zinc-500">Cadastre os tamanhos acima pra preencher as medidas.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="border-2 border-black bg-white text-sm">
            <thead>
              <tr className="bg-black text-white">
                <th className="px-3 py-2 text-left text-xs uppercase">Medida</th>
                {sizes.map((s) => (
                  <th key={s} className="min-w-16 px-2 py-2 text-center">
                    {s}
                  </th>
                ))}
                <th className="px-1" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className="border-b border-black/15">
                  <td className="p-1">
                    <input
                      value={row.label}
                      onChange={(e) => update(i, { label: e.target.value.slice(0, 40) })}
                      placeholder="Ex.: Manga"
                      aria-label={`Nome da medida ${i + 1}`}
                      className="w-32 border-2 border-black px-2 py-1.5 font-bold outline-none focus:border-brand-plasma"
                    />
                  </td>
                  {sizes.map((s) => (
                    <td key={s} className="p-1">
                      <input
                        value={row.values[s] ?? ""}
                        onChange={(e) => update(i, { values: { ...row.values, [s]: e.target.value.replace(/[^\d,.]/g, "").slice(0, 6) } })}
                        inputMode="decimal"
                        placeholder="-"
                        aria-label={`${row.label || "Medida"} tamanho ${s}`}
                        className="w-14 border-2 border-black px-1 py-1.5 text-center outline-none focus:border-brand-plasma"
                      />
                    </td>
                  ))}
                  <td className="px-1">
                    <button type="button" onClick={() => onChange(rows.filter((_, idx) => idx !== i))} aria-label={`Remover medida ${row.label}`} className="p-1 text-zinc-500 hover:text-brand-plasma">
                      <Trash2 className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sizes.length > 0 && (
        <button
          type="button"
          onClick={() => onChange([...rows, { label: "", unit: "cm", values: {} }])}
          className="inline-flex items-center gap-1.5 self-start text-sm underline"
        >
          <Plus className="size-4" /> Adicionar medida
        </button>
      )}
    </fieldset>
  );
}
