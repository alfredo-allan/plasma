'use client'

import clsx from 'clsx'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const NAVIGATION_ITEMS = [
  { text: 'Home', href: '/' },
  { text: 'Produtos', href: '/produtos' },
  { text: 'Sobre', href: '/sobre' },
  { text: 'Contato', href: '/contato' },
]

/**
 * Menu do topo como uma FAIXA preta (fita adesiva): borda grossa, sombra
 * vermelha deslocada e leve inclinação - mesma linguagem dos botões e do
 * selo da Plasma. Texto branco no preto destaca em qualquer fundo (o hero
 * cinza apagava os links). Página atual em vermelho; no desktop o hover
 * também pinta de vermelho; no toque, o item "afunda".
 */
export function HeaderNav() {
  const pathname = usePathname() ?? '/'
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href))

  return (
    <ul className="flex w-full -rotate-1 items-stretch border-2 border-black bg-zinc-950 shadow-[4px_4px_0_0_#DD3726] md:w-auto md:rotate-0">
      {NAVIGATION_ITEMS.map((item, i) => {
        const active = isActive(item.href)
        return (
          <li key={item.text} className={clsx('flex-1 md:flex-none', i > 0 && 'border-l-2 border-white/15')}>
            <Link
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={clsx(
                'flex h-10 items-center justify-center px-2 font-mono text-[13px] font-medium uppercase tracking-wider transition-colors sm:px-4 md:h-12 md:px-5 md:text-sm',
                'active:translate-y-px active:bg-brand-plasma/80',
                'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-pink',
                active ? 'bg-brand-plasma text-white' : 'text-white hover:bg-brand-plasma',
              )}
            >
              {item.text}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
