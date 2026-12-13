"use client";

import clsx from "clsx";
import { useEffect, useState } from "react";
import { Truck } from "lucide-react";
import { apiFetch } from "@/lib/apiClient";

/**
 * Selo "Frete grátis para todo o Brasil" - aparece só quando o frete grátis
 * está ligado no painel (`GET /shipping/promo`). A opção mais barata sai de
 * graça; as mais rápidas cobram só a diferença (ver `apply_free_shipping`).
 */
type Promo = { enabled: boolean; capReais: number };
let cached: Promise<Promo | null> | null = null;

function loadPromo() {
  cached ??= apiFetch<Promo>("/shipping/promo").catch(() => null);
  return cached;
}

export function useFreeShipping() {
  const [promo, setPromo] = useState<Promo | null>(null);
  useEffect(() => {
    let alive = true;
    void loadPromo().then((p) => alive && setPromo(p));
    return () => {
      alive = false;
    };
  }, []);
  return promo?.enabled ? promo : null;
}

export function FreeShippingNote({ className, detail = false }: { className?: string; detail?: boolean }) {
  const promo = useFreeShipping();
  if (!promo) return null;
  return (
    <p className={clsx("flex flex-col gap-0.5", className)} data-testid="free-shipping">
      <span className="flex w-fit items-center gap-1.5 bg-black px-2 py-1 font-mono text-[11px] font-bold uppercase text-white">
        <Truck className="size-3.5 text-brand-plasma" /> Frete grátis para todo o Brasil
      </span>
      {detail && <span className="text-xs text-zinc-500">Quer mais rápido? Você paga só a diferença.</span>}
    </p>
  );
}
