"use client";

import { FormEvent, useState } from "react";
import { rankShipping, SHIPPING_TAG_LABEL } from "@/lib/shop/bestShipping";
import { FreeShippingNote, useFreeShipping } from "./FreeShippingNote";
import { Truck } from "lucide-react";
import { calculateShipping } from "@/lib/shop/api";
import { ShippingOption } from "@/lib/shop/types";
import { formatBRL } from "@/lib/shop/format";
import { formatCep } from "@/lib/backend/viaCep";
import { CepFinder } from "@/components/store/CepFinder";

type Status = "idle" | "loading" | "done" | "error";

/**
 * Simula o cálculo de frete: valida o formato do CEP e chama
 * `calculateShipping` (mockado, com latência artificial) em `lib/shop/api.ts`.
 * Quando o backend Flask tiver um endpoint real de frete, só essa função
 * muda - o componente continua igual.
 */
export function ShippingCalculator({ items = [] }: { items?: { productId: string; quantity: number; size?: string | null }[] } = {}) {
  const [cep, setCep] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [options, setOptions] = useState<ShippingOption[]>([]);
  // com frete grátis o CEP não decide nada pro cliente - vira opcional
  // ("Ver prazo pro meu CEP"), pra ninguém achar que precisa preencher
  const freeShipping = useFreeShipping();
  const [open, setOpen] = useState(false);

  async function handleSubmit(e?: FormEvent, cepOverride?: string) {
    e?.preventDefault();
    const digits = (cepOverride ?? cep).replace(/\D/g, "");
    if (digits.length !== 8) {
      setStatus("error");
      return;
    }

    setStatus("loading");
    try {
      const result = await calculateShipping(digits, items);
      setOptions(result);
      setStatus("done");
    } catch {
      setStatus("error");
    }
  }

  if (freeShipping && !open) {
    return (
      <div className="flex flex-col gap-2 border-t border-stone-300 pt-6">
        <FreeShippingNote />
        <p className="text-xs text-zinc-600">O endereço você informa só no fechamento do pedido.</p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-fit items-center gap-1.5 text-xs font-bold underline underline-offset-4 hover:text-brand-plasma"
        >
          <Truck className="size-3.5" /> Ver prazo de entrega pro meu CEP
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 border-t border-stone-300 pt-6">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-sans text-sm uppercase">
          <Truck className="size-4" /> {freeShipping ? "Prazo de entrega" : "Calcular frete"}
        </h3>
      </div>
      <FreeShippingNote detail={!freeShipping} />

      <form onSubmit={handleSubmit} className="flex gap-2.5">
        <input
          value={cep}
          onChange={(e) => setCep(formatCep(e.target.value))}
          placeholder="00000-000"
          inputMode="numeric"
          autoComplete="postal-code"
          enterKeyHint="go"
          aria-label="CEP"
          maxLength={9}
          className="w-full max-w-[180px] rounded-lg border border-stone-300 px-3.5 py-2.5 text-base focus:border-brand-plasma focus:outline-none"
        />
        <button
          type="submit"
          disabled={status === "loading"}
          className="rounded-full border-2 border-black px-5 text-sm font-bold transition-colors hover:bg-black hover:text-white disabled:opacity-50"
        >
          {status === "loading" ? "Calculando..." : "Calcular"}
        </button>
      </form>

      {status === "error" && (
        <p className="text-sm text-red-600">CEP inválido. Confira e tente de novo.</p>
      )}

      {status === "done" && (
        <div className="flex flex-col gap-2 text-sm">
          {(() => {
            // frete grátis: só a opção grátis (a mais barata) - o cliente só quer o prazo
            const ranked = rankShipping(options, (o) => o.price, (o) => o.etaDays).best;
            const cheapest = ranked.find((r) => r.tags.includes("barato")) ?? ranked[0];
            const shown = freeShipping && cheapest ? [{ ...cheapest, tags: [] }] : ranked;
            return (
              <>
                <ul className="flex flex-col gap-2">
                  {shown.map(({ item: option, tags }) => (
                    <li key={option.id} className="flex items-center justify-between gap-3 border-2 border-black bg-white px-3.5 py-2.5">
                      <span>
                        {option.label}
                        {tags.map((t) => (
                          <span key={t} className="ml-1.5 inline-block border border-black bg-brand-pink px-1.5 align-middle font-mono text-[10px] font-bold uppercase">
                            {SHIPPING_TAG_LABEL[t]}
                          </span>
                        ))}
                        <span className="block text-xs text-zinc-500">até {option.etaDays} dias úteis</span>
                      </span>
                      <span className="font-bold">{option.price === 0 ? "Grátis" : formatBRL(option.price)}</span>
                    </li>
                  ))}
                </ul>
              </>
            );
          })()}
        </div>
      )}

      <CepFinder
        className="text-xs font-normal"
        onPick={(a) => {
          setCep(a.cep);
          void handleSubmit(undefined, a.cep);
        }}
      />
    </div>
  );
}
