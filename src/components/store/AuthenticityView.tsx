"use client";

import clsx from "clsx";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BadgeCheck, ShieldAlert, ShieldCheck } from "lucide-react";
import { ApiError, resolveMediaUrl } from "@/lib/apiClient";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { getMyAuthNotes, maskSerial, verifyAuthNote, type CustomerAuthNote, type VerifyResult } from "@/lib/backend/authNotes";
import { ShopButton } from "@/components/shop/ShopButton";
import { AccountPageHeader } from "./AccountPageHeader";
import { AuthNoteCard } from "./AuthNoteCard";

/**
 * `/conta/autenticidade` - toda peça Plasma vai com uma cédula antiga
 * brasileira de verdade, cadastrada pela loja. Aqui o cliente (logado):
 *  - vê as notas das peças que comprou;
 *  - CONFERE uma nota digitando o número de série impresso nela (serve
 *    também pra quem comprou a peça usada de outra pessoa).
 */
export function AuthenticityView() {
  const { token } = useRequireAuth("/conta/autenticidade");
  const [mine, setMine] = useState<CustomerAuthNote[] | null>(null);
  const [serial, setSerial] = useState("");
  const [denomination, setDenomination] = useState("");
  const [askValue, setAskValue] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!token) return;
    getMyAuthNotes(token).then(setMine).catch(() => setMine([]));
  }, [token]);

  async function check(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setResult(null);
    setChecking(true);
    try {
      setResult(await verifyAuthNote(token, serial, askValue ? denomination : undefined));
    } catch (err) {
      if (err instanceof ApiError && err.code === "needs_denomination") {
        setAskValue(true);
        setError("Essa série existe em mais de uma cédula. Digite também o VALOR impresso na nota.");
      } else if (err instanceof ApiError && err.status === 429) {
        setError("Muitas consultas seguidas. Tenta de novo daqui a pouco.");
      } else {
        setError(err instanceof ApiError ? err.message : "Não deu pra consultar agora.");
      }
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <AccountPageHeader
        title="Autenticidade Plasma"
        subtitle="Toda peça Plasma vai com uma cédula antiga brasileira, cadastrada por nós. Confira aqui se a sua é legítima."
      />

      <form onSubmit={check} className="flex flex-col gap-4 border-2 border-black bg-white p-5 shadow-[6px_6px_0_0_#000]">
        <label className="flex flex-col gap-2 font-bold">
          Número de série da nota
          <input
            value={maskSerial(serial)}
            onChange={(e) => {
              setSerial(e.target.value);
              setResult(null);
            }}
            placeholder="A 4169014085 A"
            autoCapitalize="characters"
            autoComplete="off"
            className="h-14 border-2 border-black px-4 font-mono text-2xl tracking-[0.2em] outline-none focus:border-brand-plasma"
          />
          <span className="text-xs font-normal text-zinc-500">
            Está impresso na cédula, duas vezes: uma letra, 10 números e outra letra.
          </span>
        </label>
        {askValue && (
          <label className="flex flex-col gap-2 font-bold">
            Valor impresso na nota
            <input
              value={denomination}
              onChange={(e) => setDenomination(e.target.value.replace(/\D/g, ""))}
              inputMode="numeric"
              placeholder="50000"
              className="h-12 border-2 border-black px-4 text-lg outline-none focus:border-brand-plasma"
            />
          </label>
        )}
        <ShopButton type="submit" size="lg" disabled={checking || serial.replace(/\W/g, "").length < 6} className="self-start">
          <ShieldCheck className="size-5" /> {checking ? "Conferindo…" : "Conferir autenticidade"}
        </ShopButton>
        {error && (
          <p className="text-sm font-bold text-brand-plasma" role="alert">
            {error}
          </p>
        )}
      </form>

      {result && (
        <div
          role="status"
          data-testid="verify-result"
          className={clsx(
            "flex flex-col gap-3 border-4 p-5 sm:flex-row sm:items-center",
            result.authentic ? "border-emerald-700 bg-emerald-50" : "border-brand-plasma bg-red-50",
          )}
        >
          {result.authentic ? <BadgeCheck className="size-12 shrink-0 text-emerald-700" /> : <ShieldAlert className="size-12 shrink-0 text-brand-plasma" />}
          <div className="flex flex-col gap-1">
            <p className="font-sans uppercase ~text-xl/2xl">{result.authentic ? "Peça Plasma autêntica" : "Nota não reconhecida"}</p>
            {result.authentic ? (
              <>
                <p className="text-sm">
                  Nota <strong className="font-mono">{result.serial}</strong> · {result.valueLabel}
                  {result.portrait && ` · ${result.portrait}`}
                </p>
                {result.product?.title && (
                  <p className="text-sm">
                    Acompanha: <strong>{result.product.title}</strong> {[result.product.color, result.product.size].filter(Boolean).join(" · ")}
                    {result.issuedMonth && ` · emitida em ${result.issuedMonth}`}
                  </p>
                )}
                <p className="text-xs text-zinc-600">
                  {result.ownedByYou ? (
                    <>
                      Essa nota é sua - pedido{" "}
                      <Link href={`/pedido/${result.orderId}`} className="underline">
                        {result.orderId}
                      </Link>
                      .
                    </>
                  ) : (
                    "Essa peça foi vendida pela Plasma (para outra pessoa). Se você comprou usada, ela é original."
                  )}
                </p>
              </>
            ) : (
              <p className="text-sm">
                A série <strong className="font-mono">{result.serial}</strong> não está vinculada a nenhuma peça Plasma. Confira se digitou certo -
                se estiver certo, essa peça <strong>não é original</strong>. Fala com a gente em{" "}
                <Link href="/contato" className="underline">
                  Contato
                </Link>
                .
              </p>
            )}
          </div>
          {result.authentic && result.photoUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- foto da cédula cadastrada
            <img src={resolveMediaUrl(result.photoUrl) ?? result.photoUrl} alt="" className="h-24 w-full border border-black/20 object-cover sm:ml-auto sm:w-48" />
          )}
        </div>
      )}

      <section className="flex flex-col gap-4">
        <h2 className="font-sans uppercase ~text-lg/xl">Suas notas</h2>
        {mine === null ? (
          <div className="h-28 animate-pulse bg-black/5" />
        ) : mine.length === 0 ? (
          <p className="text-sm text-zinc-600">
            Assim que a gente separar o seu pedido, a nota que vai junto com a peça aparece aqui.
          </p>
        ) : (
          mine.map((n) => <AuthNoteCard key={n.serial + n.valueLabel} note={n} />)
        )}
      </section>
    </div>
  );
}
