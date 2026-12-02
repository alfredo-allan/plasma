"use client";

import clsx from "clsx";
import type { ReactNode } from "react";
import { BackendRequired, isBackendMissing } from "@/components/store/BackendRequired";

/** Peças visuais do painel - mesma linguagem da loja (borda preta + sombra dura). */

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={clsx("border-2 border-black bg-white shadow-[4px_4px_0_#000]", className)}>{children}</div>;
}

export function PanelTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-black px-5 py-4">
      <h2 className="font-sans uppercase ~text-base/lg">{children}</h2>
      {action}
    </div>
  );
}

export function AdminButton({
  children,
  tone = "dark",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "dark" | "red" | "light" }) {
  return (
    <button
      type="button"
      className={clsx(
        "inline-flex items-center justify-center gap-1.5 border-2 border-black px-3 py-1.5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        tone === "dark" && "bg-black text-white hover:bg-brand-plasma",
        tone === "red" && "bg-brand-plasma text-white hover:bg-black",
        tone === "light" && "bg-white text-black hover:bg-black hover:text-white",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export const inputClass =
  "w-full border-2 border-black bg-white px-3 py-2 text-sm outline-none focus:shadow-[3px_3px_0_#DD3726]";

export function Loading() {
  return <div className="h-48 animate-pulse bg-black/5" aria-busy="true" />;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="px-5 py-10 text-center text-sm text-zinc-500">{children}</p>;
}

/** Erro de carregamento padrão (inclui o caso "sem backend") */
export function LoadError({ error, feature }: { error: unknown; feature: string }) {
  if (isBackendMissing(error)) return <BackendRequired feature={feature} />;
  const message = error instanceof Error ? error.message : "Erro desconhecido.";
  return <p className="border-2 border-brand-plasma bg-brand-plasma/10 p-4 text-sm">Não deu pra carregar: {message}</p>;
}

export const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
