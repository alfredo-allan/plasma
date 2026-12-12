import Link from "next/link";
import type { ReactNode } from "react";
import { Bounded } from "@/components/Bounded";
import { LEGAL } from "@/lib/legal";

/**
 * Esqueleto das páginas legais: título grande, data de revisão, índice
 * (lateral no desktop, no topo no celular) e as seções numeradas. Mesma
 * linguagem dos cartões da loja: borda preta, sombra deslocada, creme.
 */
export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

const OTHER_PAGES = [
  { href: "/termos", label: "Termos de Uso" },
  { href: "/privacidade", label: "Privacidade" },
  { href: "/trocas", label: "Trocas e Devoluções" },
];

export function LegalPage({
  title,
  intro,
  sections,
  current,
}: {
  title: string;
  intro: ReactNode;
  sections: LegalSection[];
  current: string;
}) {
  return (
    <Bounded as="main" className="pb-16">
      <header className="mb-8 border-b-2 border-black pb-6">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-zinc-500">{LEGAL.marca} · Políticas</p>
        <h1 className="mt-2 font-sans uppercase leading-none ~text-4xl/7xl">{title}</h1>
        <p className="mt-3 font-mono text-xs text-zinc-500">Atualizado em {LEGAL.atualizadoEm}</p>
        <div className="mt-5 max-w-3xl text-base leading-relaxed text-zinc-800">{intro}</div>
      </header>

      <div className="grid gap-10 lg:grid-cols-[16rem,1fr]">
        <nav aria-label="Nesta página" className="lg:sticky lg:top-32 lg:self-start">
          <ol className="flex flex-col border-2 border-black bg-brand-gray text-sm [box-shadow:4px_4px_0_#000]">
            {sections.map((s, i) => (
              <li key={s.id} className="border-b border-black/15 last:border-b-0">
                <a href={`#${s.id}`} className="flex gap-2 px-3 py-2 hover:bg-black hover:text-white">
                  <span className="font-mono text-xs opacity-60">{String(i + 1).padStart(2, "0")}</span>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
          <ul className="mt-4 flex flex-col gap-1 text-sm">
            {OTHER_PAGES.filter((p) => p.href !== current).map((p) => (
              <li key={p.href}>
                <Link href={p.href} className="font-bold underline underline-offset-4 hover:text-brand-plasma">
                  {p.label} →
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex max-w-3xl flex-col gap-10">
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="scroll-mt-32">
              <h2 className="mb-3 flex items-baseline gap-3 font-sans uppercase ~text-xl/2xl">
                <span className="font-mono text-sm text-brand-plasma">{String(i + 1).padStart(2, "0")}</span>
                {s.title}
              </h2>
              <div className="legal-body flex flex-col gap-3 text-[15px] leading-relaxed text-zinc-800">{s.body}</div>
            </section>
          ))}
          <p className="border-t-2 border-black pt-4 text-sm text-zinc-600">
            Dúvidas sobre esta página? Fale com a gente em{" "}
            <a href={`mailto:${LEGAL.email}`} className="font-bold underline underline-offset-4 hover:text-brand-plasma">
              {LEGAL.email}
            </a>
            .
          </p>
        </div>
      </div>
    </Bounded>
  );
}

/** Bloco "quem somos" do Decreto 7.962 - só mostra o que estiver preenchido. */
export function SupplierInfo() {
  const rows = [
    ["Marca", LEGAL.marca],
    ["Razão social", LEGAL.razaoSocial],
    ["CNPJ/CPF", LEGAL.documento],
    ["Endereço", LEGAL.endereco],
    ["Cidade", LEGAL.cidade],
    ["E-mail", LEGAL.email],
    ["Site", LEGAL.site],
  ].filter(([, v]) => v);
  return (
    <dl className="grid grid-cols-[auto,1fr] gap-x-4 gap-y-1 border-2 border-black bg-white p-4 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="font-bold">{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
