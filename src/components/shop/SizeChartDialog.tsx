"use client";

import { useEffect } from "react";
import { Ruler, X } from "lucide-react";
import type { SizeChartRow } from "@/lib/shop/types";

interface Props {
  open: boolean;
  onClose: () => void;
  productName: string;
  /** Tamanhos do produto, na ordem da loja */
  sizes: string[];
  chart: SizeChartRow[];
  /** Tamanho que o cliente já marcou - a coluna fica destacada */
  selected?: string | null;
}

const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

/**
 * "Tabela de medidas" da PDP - dados do produto no banco (`sizeChart`).
 * Centralizada no desktop, folha de baixo no celular. Mostra só os
 * tamanhos que o produto tem e destaca o que o cliente selecionou.
 */
export function SizeChartDialog({ open, onClose, productName, sizes, chart, selected }: Props) {
  useEffect(() => {
    if (!open) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  const cols = sizes.filter((s) => chart.some((row) => row.values[s] !== undefined));
  const hasLength = chart.some((r) => /compr/i.test(r.label));
  const hasWidth = chart.some((r) => /larg|peito|busto|t[oó]rax/i.test(r.label));

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Tabela de medidas">
      <button type="button" aria-label="Fechar" onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" />
      <div className="relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden border-2 border-black bg-white sm:max-w-2xl">
        <div className="flex items-center justify-between gap-3 border-b-2 border-black bg-[#1c1b1a] px-5 py-3 text-white">
          <h2 className="flex items-center gap-2 font-sans uppercase ~text-base/lg">
            <Ruler className="size-5 text-brand-plasma" /> Tabela de medidas
          </h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="p-1 hover:text-brand-plasma">
            <X className="size-5" />
          </button>
        </div>

        <div className="flex flex-col gap-5 overflow-y-auto p-5">
          <p className="text-sm text-zinc-600">
            {productName} - medidas da peça em centímetros, com ela esticada numa superfície plana.
          </p>

          {cols.length === 0 ? (
            <div className="flex flex-col gap-2 border-2 border-dashed border-black/30 bg-brand-gray/60 p-4 text-sm">
              <p className="font-bold text-zinc-900">As medidas desta peça ainda não foram publicadas.</p>
              <p className="text-zinc-600">
                Chama a gente no WhatsApp (botão &quot;Compartilhar&quot; ou no rodapé) que a gente te passa comprimento e largura de cada tamanho
                na hora.
              </p>
            </div>
          ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-2 border-black text-center text-sm">
              <thead>
                <tr className="bg-black text-white">
                  <th className="px-3 py-2.5 text-left text-xs uppercase">Medida</th>
                  {cols.map((s) => (
                    <th key={s} scope="col" className={s === selected ? "bg-brand-plasma px-3 py-2.5" : "px-3 py-2.5"}>
                      {s}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {chart.map((row) => (
                  <tr key={row.label} className="border-t border-black/15">
                    <th scope="row" className="whitespace-nowrap bg-brand-gray px-3 py-2.5 text-left font-bold">
                      {row.label} <span className="font-normal text-zinc-500">({row.unit})</span>
                    </th>
                    {cols.map((s) => (
                      <td key={s} className={s === selected ? "bg-brand-plasma/10 px-3 py-2.5 font-bold" : "px-3 py-2.5"}>
                        {row.values[s] !== undefined ? fmt(row.values[s]) : "-"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}

          {(hasLength || hasWidth) && (
            <div className="flex flex-col items-center gap-4 border-t border-dashed border-stone-300 pt-5 sm:flex-row">
              <HowToMeasure length={hasLength} width={hasWidth} />
              <ul className="flex flex-col gap-2 text-sm text-zinc-700">
                {hasLength && (
                  <li>
                    <strong className="text-zinc-900">Comprimento:</strong> do ponto mais alto do ombro, colado na gola, até a barra.
                  </li>
                )}
                {hasWidth && (
                  <li>
                    <strong className="text-zinc-900">Largura:</strong> de uma costura lateral à outra, logo abaixo das mangas.
                  </li>
                )}
                <li className="text-xs text-zinc-500">
                  Dica: compare com uma camiseta sua que veste bem. Modelagem oversized - na dúvida entre dois tamanhos, o menor já fica folgado.
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Desenho simples de camiseta com as cotas de comprimento e largura */
function HowToMeasure({ length, width }: { length: boolean; width: boolean }) {
  return (
    <svg viewBox="0 0 200 180" className="w-44 shrink-0" aria-hidden>
      <path
        d="M70 18 L48 26 L14 54 L32 82 L50 70 L50 166 L150 166 L150 70 L168 82 L186 54 L152 26 L130 18 Q100 40 70 18 Z"
        fill="#F1EEE8"
        stroke="#111"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M70 18 Q100 40 130 18" fill="none" stroke="#111" strokeWidth="3" />
      {length && (
        <g stroke="#DD3726" strokeWidth="2.5" fill="#DD3726">
          <line x1="80" y1="26" x2="80" y2="160" />
          <path d="M74 32 L80 22 L86 32 Z" />
          <path d="M74 154 L80 164 L86 154 Z" />
        </g>
      )}
      {width && (
        <g stroke="#111" strokeWidth="2.5" fill="#111" strokeDasharray="0">
          <line x1="56" y1="86" x2="144" y2="86" />
          <path d="M62 80 L52 86 L62 92 Z" />
          <path d="M138 80 L148 86 L138 92 Z" />
        </g>
      )}
    </svg>
  );
}
