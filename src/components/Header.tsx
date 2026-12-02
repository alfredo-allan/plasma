import Link from 'next/link'
import React from 'react'
import { ButtonLink } from './ButtonLink'
import { Logo } from './Logo'
import { UserButton } from './auth/UserButton'
import { CartCountLabel } from './shop/CartCountLabel'
import { HeaderNav } from './HeaderNav'

export function Header() {
  return (
    <header className="header absolute left-0 right-0 top-0 z-50 ~h-32/48 ~px-4/6 ~py-4/6 hd:h-32">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-[auto,auto] items-center gap-x-6 gap-y-3 md:grid-cols-[1fr,auto,1fr] md:gap-6">

        {/* Logo */}
        <Link href="/" className="justify-self-start">
          <Logo className="w-full max-w-full h-auto md:w-[80%]" />
        </Link>

        {/* Menu de navegação */}
        <nav aria-label="Main" className="col-span-full row-start-2 flex justify-center md:col-span-1 md:col-start-2 md:row-start-1">
          <HeaderNav />
        </nav>

        {/* Conta + carrinho */}
        <div className="flex items-center gap-3 justify-self-end md:gap-5">
          <UserButton />
          <ButtonLink href="/carrinho" icon="cart" color="purple" aria-label="Carrinho">
            <span className="md:hidden"><CartCountLabel variant="short" /></span>
            <span className="hidden md:inline"><CartCountLabel variant="long" /></span>
          </ButtonLink>
        </div>
      </div>
    </header>
  )
}