"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleUserRound } from "lucide-react";
import { useAuth } from "@/lib/hooks/useAuth";
import { UserAvatar } from "./UserAvatar";

/**
 * Entrada da conta no <Header/>: "Entrar" quando deslogado; avatar + nome
 * quando logado (leva pro painel se for admin, pra /conta se for cliente).
 * Fica invisível até hidratar, pra não "piscar" de Entrar pra avatar.
 */
/** páginas com fundo escuro (Contato e Sobre usam o tema `sobre.module.css`):
 * ali o "Entrar" preto sumia no fundo - vira claro, com contorno de pílula */
const DARK_ROUTES = ["/contato", "/sobre"];

export function UserButton({ className }: { className?: string }) {
  const { user, isAuthenticated, isAdmin, isReady } = useAuth();
  const pathname = usePathname() ?? "/";
  const onDark = DARK_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));

  const href = !isAuthenticated ? "/login" : isAdmin ? "/admin" : "/conta";
  const firstName = user?.displayName.split(" ")[0];

  return (
    <Link
      href={href}
      // nunca pré-carregar: /admin depende de cookie, e uma resposta de
      // "sem permissão" guardada pelo Next sobreviveria ao login
      prefetch={false}
      aria-label={isAuthenticated ? `Minha conta (${user?.displayName})` : "Entrar na sua conta"}
      className={clsx(
        "group flex items-center gap-2 transition-[color,opacity,background-color,border-color] duration-300 ~text-lg/xl",
        onDark
          ? "rounded-full border-2 border-white/80 bg-black/40 px-2 py-1 text-white backdrop-blur-sm hover:border-brand-plasma hover:bg-brand-plasma lg:px-4"
          : "hover:text-brand-plasma",
        isReady ? "opacity-100" : "opacity-0",
        className,
      )}
    >
      {isAuthenticated ? (
        <>
          <UserAvatar user={user} className="size-9 text-base transition-transform group-hover:-rotate-6" />
          <span className="hidden lg:inline">{firstName}</span>
        </>
      ) : (
        <>
          <CircleUserRound className="size-7" strokeWidth={1.75} />
          <span className="hidden lg:inline">Entrar</span>
        </>
      )}
    </Link>
  );
}
