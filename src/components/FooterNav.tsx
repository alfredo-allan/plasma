"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight } from "lucide-react";

/**
 * Menu do rodapé no estilo "adesivo" da Plasma (borda preta grossa, sombra
 * vermelha deslocada, Bowlby, leve inclinação alternada - mesma linguagem do
 * selo "Em breve" e dos botões). No celular não existe hover, então cada item
 * já PARECE botão: alvo grande (64px), número, seta e um "afundar" ao tocar.
 *
 * Só links que existem de verdade - nada de levar o cliente pra 404.
 */
const SHOP_LINKS = [
  { text: "Camisetas", href: "/categorias/camisetas" },
  { text: "Bermudas", href: "/categorias/bermudas" },
  { text: "Calças", href: "/categorias/calcas" },
  { text: "Moletons", href: "/categorias/moletons" },
];

const QUICK_LINKS = [
  { text: "Home", href: "/" },
  { text: "Minha conta", href: "/conta" },
  { text: "Favoritos", href: "/favoritos" },
  { text: "Carrinho", href: "/carrinho" },
];

export function FooterNav() {
  const pathname = usePathname() ?? "/";
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-8">
      <p className="font-mono text-xs uppercase tracking-[0.3em] text-zinc-400">Navegue pela loja</p>

      <ul className="grid w-full grid-cols-2 gap-x-4 gap-y-5 md:grid-cols-4 md:gap-6">
        {SHOP_LINKS.map((item, i) => {
          const active = isActive(item.href);
          return (
            <li key={item.href} className={clsx(i % 2 === 0 ? "-rotate-1" : "rotate-1", "md:rotate-0")}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "group flex h-16 items-center justify-between gap-2 border-2 border-black px-3.5 transition-all duration-150 md:h-20 md:px-5",
                  "active:translate-x-[3px] active:translate-y-[3px] active:shadow-[1px_1px_0_0_#000]",
                  "md:hover:-translate-y-1 md:hover:bg-brand-plasma md:hover:text-white md:hover:shadow-[6px_6px_0_0_#000]",
                  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-pink",
                  active
                    ? "bg-brand-plasma text-white shadow-[4px_4px_0_0_#000]"
                    : "bg-brand-gray text-zinc-900 shadow-[4px_4px_0_0_#DD3726]",
                )}
              >
                <span className="flex flex-col leading-none">
                  <span className={clsx("font-mono text-[10px]", active ? "text-white/80" : "text-zinc-500 md:group-hover:text-white/80")}>
                    0{i + 1}
                  </span>
                  <span className="mt-1 font-sans uppercase ~text-base/xl">{item.text}</span>
                </span>
                <ArrowUpRight
                  aria-hidden
                  className="size-5 shrink-0 transition-transform group-active:translate-x-0.5 group-active:-translate-y-0.5 md:size-6 md:group-hover:translate-x-0.5 md:group-hover:-translate-y-0.5"
                />
              </Link>
            </li>
          );
        })}
      </ul>

      <ul className="flex flex-wrap justify-center gap-x-2 gap-y-2 font-mono text-sm">
        {QUICK_LINKS.map((item) => {
          const active = isActive(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "inline-flex h-11 items-center rounded-full border-2 px-4 transition-colors",
                  active
                    ? "border-brand-plasma bg-brand-plasma text-white"
                    : "border-white/25 text-zinc-200 active:border-brand-plasma active:text-white md:hover:border-brand-plasma md:hover:text-white",
                )}
              >
                {item.text}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
