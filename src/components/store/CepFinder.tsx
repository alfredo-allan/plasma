"use client";

import clsx from "clsx";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { MapPin, Search, X } from "lucide-react";
import { UFS, searchCepByAddress, type ViaCepAddress } from "@/lib/backend/viaCep";

type Result = ViaCepAddress & { range: string };

/**
 * "Não sei meu CEP" - busca o CEP pelo endereço (UF + cidade + rua) na
 * ViaCEP. No celular abre como gaveta que sobe de baixo (campos grandes,
 * resultados com área de toque grande, teclado não cobre o botão); no
 * desktop vira um modal centralizado. Escolher um resultado devolve o
 * endereço completo pra quem chamou (`onPick`).
 */
export function CepFinder({
  onPick,
  initialState,
  initialCity,
  className,
}: {
  onPick: (address: ViaCepAddress) => void;
  initialState?: string;
  initialCity?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={clsx("self-start justify-self-start text-sm font-bold underline decoration-2 underline-offset-4 hover:text-brand-plasma", className)}
      >
        Não sei meu CEP
      </button>
      {open && (
        <CepFinderSheet
          initialState={initialState}
          initialCity={initialCity}
          onClose={() => setOpen(false)}
          onPick={(a) => {
            setOpen(false);
            onPick(a);
          }}
        />
      )}
    </>
  );
}

function CepFinderSheet({
  onClose,
  onPick,
  initialState,
  initialCity,
}: {
  onClose: () => void;
  onPick: (address: ViaCepAddress) => void;
  initialState?: string;
  initialCity?: string;
}) {
  const [uf, setUf] = useState((initialState || "SP").toUpperCase());
  const [city, setCity] = useState(initialCity || (initialState ? "" : "São Paulo"));
  const [street, setStreet] = useState("");
  const [results, setResults] = useState<Result[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const streetRef = useRef<HTMLInputElement>(null);

  // trava a rolagem da página atrás + Esc fecha + foco no campo da rua
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const t = setTimeout(() => streetRef.current?.focus(), 50);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
  }, [onClose]);

  async function search(e?: FormEvent) {
    e?.preventDefault();
    if (city.trim().length < 3 || street.trim().length < 3) {
      setError("Digite pelo menos 3 letras da cidade e da rua.");
      return;
    }
    // some o teclado no celular pra mostrar os resultados
    (document.activeElement as HTMLElement | null)?.blur();
    setError(null);
    setLoading(true);
    const found = await searchCepByAddress(uf, city, street);
    setLoading(false);
    if (found === null) {
      setError("A busca de CEP não respondeu agora. Tenta de novo em instantes.");
      setResults(null);
      return;
    }
    setResults(found);
  }

  const inputClass =
    "h-12 w-full border-2 border-black bg-white px-3 text-base text-black outline-none focus:shadow-[3px_3px_0_#DD3726]";

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center" role="presentation">
      <button type="button" aria-label="Fechar" onClick={onClose} className="absolute inset-0 bg-black/60" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cep-finder-title"
        className="relative flex max-h-[92dvh] w-full flex-col border-black bg-[#fffdf8] sm:max-w-lg sm:border-4 sm:shadow-[8px_8px_0_#000]"
      >
        <div className="flex items-center justify-between border-b-2 border-black px-4 py-3">
          <span aria-hidden className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-black/30 sm:hidden" />
          <h2 id="cep-finder-title" className="font-sans text-lg uppercase">
            Achar meu CEP
          </h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="-mr-2 p-2">
            <X className="size-6" />
          </button>
        </div>

        <form onSubmit={search} className="grid grid-cols-[5.5rem,1fr] gap-3 border-b-2 border-black p-4">
          <label className="flex flex-col gap-1 text-sm">
            UF
            <select value={uf} onChange={(e) => setUf(e.target.value)} className={inputClass} autoComplete="address-level1">
              {UFS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Cidade
            <input value={city} onChange={(e) => setCity(e.target.value)} className={inputClass} autoComplete="address-level2" enterKeyHint="next" />
          </label>
          <label className="col-span-2 flex flex-col gap-1 text-sm">
            Rua, avenida…
            <input
              ref={streetRef}
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder="ex.: Paulista"
              className={inputClass}
              autoComplete="address-line1"
              enterKeyHint="search"
            />
            <span className="text-xs text-zinc-500">Não precisa do nome completo nem do número.</span>
          </label>
          <button
            type="submit"
            disabled={loading}
            className="col-span-2 flex h-12 items-center justify-center gap-2 border-2 border-black bg-brand-plasma font-bold uppercase text-white shadow-[3px_3px_0_#000] active:translate-y-0.5 active:shadow-none disabled:opacity-60"
          >
            <Search className="size-5" /> {loading ? "Buscando…" : "Buscar CEP"}
          </button>
          {error && (
            <p role="alert" className="col-span-2 text-sm font-bold text-brand-plasma">
              {error}
            </p>
          )}
        </form>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]" aria-live="polite">
          {results !== null && results.length === 0 && (
            <p className="p-4 text-sm text-zinc-600">
              Nada encontrado. Confira a cidade e tente só uma parte do nome da rua (ex.: &quot;Paulista&quot; em vez de &quot;Avenida
              Paulista&quot;).
            </p>
          )}
          {results && results.length > 0 && (
            <>
              <p className="px-4 pt-3 text-xs uppercase tracking-wider text-zinc-500">
                {results.length} resultado(s) · toque no seu
              </p>
              <ul>
                {results.map((r) => (
                  <li key={r.cep + r.range + r.street} className="border-b border-black/10 last:border-b-0">
                    <button
                      type="button"
                      onClick={() => onPick(r)}
                      className="flex w-full items-start gap-3 px-4 py-3.5 text-left active:bg-brand-pink/40 sm:hover:bg-brand-pink/30"
                    >
                      <MapPin className="mt-0.5 size-5 shrink-0 text-brand-plasma" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold">{r.street}</span>
                        <span className="block text-sm text-zinc-600">
                          {[r.neighborhood, `${r.city}/${r.state}`].filter(Boolean).join(" · ")}
                        </span>
                        {r.range && <span className="block text-xs text-zinc-500">{r.range}</span>}
                      </span>
                      <span className="shrink-0 font-mono text-base font-bold">{r.cep}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
