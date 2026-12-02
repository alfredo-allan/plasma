"use client";

import clsx from "clsx";
import { useRef, useState } from "react";
import { Bold, Heading2, Italic, LayoutTemplate, List, ListOrdered, Minus, Quote, Rows3 } from "lucide-react";
import { RichText } from "@/components/shop/RichText";
import { inputClass } from "./ui";

interface Props {
  value: string;
  onChange: (value: string) => void;
}

/** Modelo de descrição - estrutura que funciona bem em loja de roupa */
const TEMPLATE = `Uma frase de abertura que vende a peça - o clima, a história, pra quem ela é.

> Frase de impacto em destaque.

## Destaques
- **Caimento:** como a peça veste no corpo
- **Malha:** gramatura, toque, se fica transparente ou não
- **Gola:** acabamento e durabilidade

## Ficha técnica
- **Composição:** 100% algodão
- **Gramatura:** 240 g/m²
- **Modelagem:** Oversized`;

type Action =
  | { kind: "wrap"; mark: string; placeholder: string }
  | { kind: "prefix"; prefix: string | ((i: number) => string); placeholder: string }
  | { kind: "block"; text: string };

/**
 * Campo de descrição com formatação (Markdown enxuto - ver
 * `lib/richText/parse.ts`). A barra insere a marcação no texto; a aba
 * "Pré-visualizar" usa o MESMO <RichText/> da página do produto.
 */
export function RichTextEditor({ value, onChange }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [tab, setTab] = useState<"write" | "preview">("write");

  function apply(action: Action) {
    const el = ref.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    let next = value;
    let selStart = start;
    let selEnd = end;

    if (action.kind === "wrap") {
      const { mark } = action;
      const selected = value.slice(start, end);
      const isWrapped = value.slice(start - mark.length, start) === mark && value.slice(end, end + mark.length) === mark;
      if (isWrapped) {
        // clicar de novo tira a formatação
        next = value.slice(0, start - mark.length) + selected + value.slice(end + mark.length);
        selStart = start - mark.length;
        selEnd = end - mark.length;
      } else {
        const text = selected || action.placeholder;
        next = value.slice(0, start) + mark + text + mark + value.slice(end);
        selStart = start + mark.length;
        selEnd = selStart + text.length;
      }
    } else if (action.kind === "prefix") {
      // aplica no começo de cada linha selecionada
      const lineStart = value.lastIndexOf("\n", start - 1) + 1;
      const lineEndIdx = value.indexOf("\n", end);
      const lineEnd = lineEndIdx === -1 ? value.length : lineEndIdx;
      const block = value.slice(lineStart, lineEnd);
      const lines = block.split("\n");
      const pre = (i: number) => (typeof action.prefix === "function" ? action.prefix(i) : action.prefix);
      const strip = /^(#{1,3}\s+|[-*•]\s+(\*\*.+?:\*\*\s*)?|\d+[.)]\s+|>\s?)/;
      const allHave = lines.every((l, i) => l.startsWith(pre(i)) || (typeof action.prefix === "function" && /^\d+[.)]\s/.test(l)));
      const replaced = allHave
        ? lines.map((l) => l.replace(strip, "")).join("\n")
        : lines.map((l, i) => pre(i) + (l.replace(strip, "") || (lines.length === 1 ? action.placeholder : ""))).join("\n");
      next = value.slice(0, lineStart) + replaced + value.slice(lineEnd);
      selStart = lineStart;
      selEnd = lineStart + replaced.length;
      if (!allHave && lines.length === 1 && !block.replace(strip, "")) {
        selStart = lineStart + pre(0).length;
        selEnd = selStart + action.placeholder.length;
      }
    } else {
      const before = value.slice(0, start);
      const gapBefore = before === "" || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
      const insert = `${gapBefore}${action.text}\n\n`;
      next = before + insert + value.slice(end);
      selStart = selEnd = start + insert.length;
    }

    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(selStart, selEnd);
    });
  }

  const tools: { label: string; icon: typeof Bold; action: Action; hint?: string }[] = [
    { label: "Título de seção", icon: Heading2, action: { kind: "prefix", prefix: "## ", placeholder: "Título" } },
    { label: "Negrito", hint: "Ctrl+B", icon: Bold, action: { kind: "wrap", mark: "**", placeholder: "texto" } },
    { label: "Itálico", hint: "Ctrl+I", icon: Italic, action: { kind: "wrap", mark: "*", placeholder: "texto" } },
    { label: "Lista", icon: List, action: { kind: "prefix", prefix: "- ", placeholder: "item" } },
    { label: "Lista numerada", icon: ListOrdered, action: { kind: "prefix", prefix: (i) => `${i + 1}. `, placeholder: "passo" } },
    { label: "Linha de ficha técnica (Rótulo: valor)", icon: Rows3, action: { kind: "prefix", prefix: "- **Rótulo:** ", placeholder: "valor" } },
    { label: "Destaque", icon: Quote, action: { kind: "prefix", prefix: "> ", placeholder: "frase em destaque" } },
    { label: "Divisória", icon: Minus, action: { kind: "block", text: "---" } },
  ];

  return (
    <div className="flex flex-col border-2 border-black bg-white text-sm font-normal normal-case tracking-normal">
      <div className="flex flex-wrap items-center gap-1 border-b-2 border-black bg-brand-gray px-2 py-1.5">
        {tools.map(({ label, hint, icon: Icon, action }) => (
          <button
            key={label}
            type="button"
            title={hint ? `${label} (${hint})` : label}
            aria-label={label}
            disabled={tab === "preview"}
            onMouseDown={(e) => e.preventDefault()} // não perde a seleção do texto
            onClick={() => apply(action)}
            className="flex size-8 items-center justify-center hover:bg-white disabled:opacity-30"
          >
            <Icon className="size-4" />
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-black/20" />
        <button
          type="button"
          onClick={() => {
            if (value.trim() && !window.confirm("Substituir o texto atual pelo modelo?")) return;
            onChange(TEMPLATE);
            setTab("write");
          }}
          className="flex h-8 items-center gap-1.5 px-2 text-xs font-bold uppercase hover:bg-white"
        >
          <LayoutTemplate className="size-4" /> Modelo
        </button>

        <div className="ml-auto flex text-xs font-bold uppercase" role="tablist">
          {(["write", "preview"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={clsx("h-8 px-3", tab === t ? "bg-black text-white" : "hover:bg-white")}
            >
              {t === "write" ? "Escrever" : "Pré-visualizar"}
            </button>
          ))}
        </div>
      </div>

      {tab === "write" ? (
        <textarea
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (!(e.ctrlKey || e.metaKey)) return;
            const k = e.key.toLowerCase();
            if (k === "b" || k === "i") {
              e.preventDefault();
              apply(k === "b" ? { kind: "wrap", mark: "**", placeholder: "texto" } : { kind: "wrap", mark: "*", placeholder: "texto" });
            }
          }}
          rows={14}
          placeholder="Escreva a descrição. Use a barra acima - ou clique em Modelo pra começar com uma estrutura pronta."
          className={clsx(inputClass, "min-h-64 resize-y border-0 font-mono text-[13px] leading-relaxed focus:ring-0")}
          aria-label="Descrição do produto"
        />
      ) : (
        <div className="min-h-64 p-4">
          {value.trim() ? <RichText source={value} /> : <p className="text-sm text-zinc-400">Nada pra mostrar ainda.</p>}
        </div>
      )}

      <p className="border-t border-black/10 px-3 py-1.5 text-[11px] text-zinc-500">
        <code>## título</code> · <code>**negrito**</code> · <code>*itálico*</code> · <code>- lista</code> · <code>- **Rótulo:** valor</code> = ficha ·{" "}
        <code>&gt; destaque</code> · <code>---</code> divisória
      </p>
    </div>
  );
}
