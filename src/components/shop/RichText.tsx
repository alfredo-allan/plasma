import clsx from "clsx";
import { Fragment } from "react";
import { parseRichText, type Inline } from "@/lib/richText/parse";

function Inlines({ nodes }: { nodes: Inline[] }) {
  return (
    <>
      {nodes.map((n, i) =>
        n.type === "text" ? (
          <Fragment key={i}>{n.value}</Fragment>
        ) : n.type === "bold" ? (
          <strong key={i} className="font-bold text-zinc-900">
            <Inlines nodes={n.children} />
          </strong>
        ) : (
          <em key={i}>
            <Inlines nodes={n.children} />
          </em>
        ),
      )}
    </>
  );
}

/**
 * Desenha a descrição formatada (ver sintaxe em `lib/richText/parse.ts`).
 * Mesma peça na página do produto e na pré-visualização do painel - o que
 * o admin vê é exatamente o que o cliente vê.
 */
export function RichText({ source, className }: { source: string; className?: string }) {
  const blocks = parseRichText(source);
  return (
    <div className={clsx("flex flex-col gap-3.5 text-sm leading-relaxed text-zinc-700", className)}>
      {blocks.map((b, i) => {
        switch (b.type) {
          case "heading":
            return (
              <h3 key={i} className="mt-2 flex items-center gap-2 font-sans text-base uppercase leading-tight text-zinc-900 first:mt-0">
                <span aria-hidden className="h-4 w-1.5 shrink-0 bg-brand-plasma" />
                <span>
                  <Inlines nodes={b.children} />
                </span>
              </h3>
            );
          case "paragraph":
            return (
              <p key={i}>
                <Inlines nodes={b.children} />
              </p>
            );
          case "quote":
            return (
              <blockquote key={i} className="border-l-4 border-brand-plasma bg-brand-gray/70 px-4 py-3 font-medium italic text-zinc-900">
                <Inlines nodes={b.children} />
              </blockquote>
            );
          case "divider":
            return <hr key={i} className="my-1 border-dashed border-stone-300" />;
          case "list":
            return b.ordered ? (
              <ol key={i} className="flex list-none flex-col gap-2 [counter-reset:item]">
                {b.items.map((item, j) => (
                  <li key={j} className="flex gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center bg-zinc-900 text-xs font-bold text-white">{j + 1}</span>
                    <span className="pt-0.5">
                      <Inlines nodes={item} />
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <ul key={i} className="flex flex-col gap-2">
                {b.items.map((item, j) => (
                  <li key={j} className="flex gap-2.5">
                    <span aria-hidden className="mt-[0.55em] size-1.5 shrink-0 rotate-45 bg-brand-plasma" />
                    <span>
                      <Inlines nodes={item} />
                    </span>
                  </li>
                ))}
              </ul>
            );
          case "specs":
            return (
              <dl key={i} className="border-2 border-black">
                {b.rows.map((row, j) => (
                  <div key={j} className="grid grid-cols-[minmax(7rem,38%)_1fr] border-b border-black/15 last:border-b-0">
                    <dt className="bg-brand-gray px-3 py-2 text-xs font-bold uppercase tracking-wide text-zinc-900">
                      <Inlines nodes={row.label} />
                    </dt>
                    <dd className="px-3 py-2">
                      <Inlines nodes={row.value} />
                    </dd>
                  </div>
                ))}
              </dl>
            );
        }
      })}
    </div>
  );
}
