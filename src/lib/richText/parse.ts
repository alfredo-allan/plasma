/**
 * Descrição com formatação - um Markdown ENXUTO, escrito no painel e
 * guardado como texto puro no Flask (coluna `description`, sem mudar o
 * banco). Texto antigo, sem marcação, continua aparecendo como parágrafo.
 *
 * Sintaxe aceita (a barra do painel insere tudo isso com um clique):
 *   ## Título de seção        -> subtítulo
 *   **negrito**  *itálico*    -> ênfase
 *   - item                    -> lista com marcador
 *   - **Rótulo:** valor       -> linha de ficha técnica (valor curto) ou
 *                                item com rótulo em negrito (valor longo)
 *   1. item                   -> lista numerada
 *   > frase                   -> destaque (caixa com borda vermelha)
 *   ---                       -> divisória
 *   linha em branco           -> novo parágrafo
 *
 * O parser devolve uma árvore de dados (não HTML). Quem desenha é o
 * <RichText/>, com elementos React - nenhum `dangerouslySetInnerHTML`,
 * então ninguém injeta script pela descrição.
 */

export type Inline =
  | { type: "text"; value: string }
  | { type: "bold"; children: Inline[] }
  | { type: "italic"; children: Inline[] };

export type Block =
  | { type: "heading"; children: Inline[] }
  | { type: "paragraph"; children: Inline[] }
  | { type: "quote"; children: Inline[] }
  | { type: "divider" }
  | { type: "list"; ordered: boolean; items: Inline[][] }
  | { type: "specs"; rows: { label: Inline[]; value: Inline[] }[] };

const HEADING = /^#{1,3}\s+(.*)$/;
const BULLET = /^[-*•]\s+(.*)$/;
const ORDERED = /^\d+[.)]\s+(.*)$/;
const QUOTE = /^>\s?(.*)$/;
const DIVIDER = /^(-{3,}|\*{3,}|_{3,})$/;
/** "- **Composição:** 100% algodão" -> linha de ficha */
const SPEC = /^\*\*(.+?):\*\*\s*(.+)$/;
/**
 * Valor curto ("100% algodão") vira linha de ficha (tabela); valor longo
 * (uma explicação) fica como item de lista com o rótulo em negrito - tabela
 * com parágrafo dentro fica pesada, principalmente no celular.
 */
const SPEC_MAX_VALUE = 60;

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  // **negrito** primeiro (senão o * do itálico come metade), depois *itálico*
  const re = /\*\*(.+?)\*\*|\*(?!\s)(.+?)(?<!\s)\*/g;
  let last = 0;
  for (const m of src.matchAll(re)) {
    if (m.index! > last) out.push({ type: "text", value: src.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ type: "bold", children: parseInline(m[1]) });
    else out.push({ type: "italic", children: [{ type: "text", value: m[2] }] });
    last = m.index! + m[0].length;
  }
  if (last < src.length) out.push({ type: "text", value: src.slice(last) });
  return out;
}

export function parseRichText(src: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ type: "paragraph", children: parseInline(para.join(" ")) });
    para = [];
  };

  for (const raw of src.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    let m: RegExpMatchArray | null;
    if (DIVIDER.test(line)) {
      flush();
      blocks.push({ type: "divider" });
    } else if ((m = line.match(HEADING))) {
      flush();
      blocks.push({ type: "heading", children: parseInline(m[1]) });
    } else if ((m = line.match(QUOTE))) {
      flush();
      const prev = blocks[blocks.length - 1];
      // linhas ">" seguidas viram um destaque só
      if (prev?.type === "quote") prev.children.push({ type: "text", value: " " }, ...parseInline(m[1]));
      else blocks.push({ type: "quote", children: parseInline(m[1]) });
    } else if ((m = line.match(BULLET)) || (m = line.match(ORDERED))) {
      flush();
      const ordered = ORDERED.test(line);
      const content = m[1];
      const specMatch = !ordered ? content.match(SPEC) : null;
      const spec = specMatch && specMatch[2].length <= SPEC_MAX_VALUE ? specMatch : null;
      const prev = blocks[blocks.length - 1];
      if (spec) {
        const row = { label: parseInline(spec[1]), value: parseInline(spec[2]) };
        if (prev?.type === "specs") prev.rows.push(row);
        else blocks.push({ type: "specs", rows: [row] });
      } else if (prev?.type === "list" && prev.ordered === ordered) {
        prev.items.push(parseInline(content));
      } else {
        blocks.push({ type: "list", ordered, items: [parseInline(content)] });
      }
    } else {
      para.push(line);
    }
  }
  flush();
  return blocks;
}

/** Versão sem marcação - pra <meta description>, compartilhamento etc. */
export function richTextToPlain(src: string, maxLength = 160): string {
  const text = src
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.trim().replace(/^(#{1,3}|[-*•]|\d+[.)]|>)\s+/, "").replace(/^(-{3,}|\*{3,}|_{3,})$/, ""))
    .filter(Boolean)
    .join(" ")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 1).trimEnd()}…` : text;
}
