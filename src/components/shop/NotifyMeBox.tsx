"use client";

import clsx from "clsx";
import { useEffect, useState } from "react";
import { BellRing, Check } from "lucide-react";
import { useAuth } from "@/lib/hooks/useAuth";
import { ApiError } from "@/lib/apiClient";
import { getMyWaitlist, joinWaitlist } from "@/lib/backend/waitlist";
import { isBackendMissing } from "@/components/store/BackendRequired";
import { ShopButton } from "./ShopButton";

interface NotifyMeBoxProps {
  productId: string;
  productName: string;
  /** "coming_soon" = pré-lançamento; "sold_out" = esgotado */
  reason: "coming_soon" | "sold_out";
  /** Tamanhos do produto - o cliente pode dizer qual quer (opcional) */
  sizes: string[];
  /**
   * Tamanho escolhido no seletor da própria PDP. Quando a PDP controla o
   * tamanho (`undefined` = não controla), o box não mostra o select dele.
   */
  selectedSize?: string | null;
  /** Avisado quando ESTE clique virou um interesse novo (não repetido) */
  onJoined?: () => void;
}

/**
 * "Tenho interesse" / "Avise-me" - mesmo fluxo da Scathon
 * (`NotifyMeButton.tsx` + `POST /api/v1/waitlist`):
 *
 * - Logado: UM clique, usa o e-mail e o nome da conta (o backend ignora o
 *   que vier no corpo e usa a conta) - e já sabe se a pessoa está na lista
 *   (`GET /me/waitlist`), em qualquer aparelho.
 * - Visitante: e-mail (obrigatório) + nome (opcional), sem obrigar cadastro.
 *
 * Cada interesse vira uma linha na lista de espera - é isso que o painel
 * soma em Admin > Interesse (termômetro do lançamento). O e-mail de
 * "chegou" sai sozinho quando o produto vira comprável.
 */
export function NotifyMeBox({ productId, productName, reason, sizes, selectedSize, onJoined }: NotifyMeBoxProps) {
  const { token, user, isAuthenticated, isReady } = useAuth();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [ownSize, setOwnSize] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "already">("idle");
  const [error, setError] = useState<string | null>(null);

  const controlled = selectedSize !== undefined;
  const size = controlled ? selectedSize ?? "" : ownSize;
  const comingSoon = reason === "coming_soon";

  // logado: já está na lista? (some se a pessoa trocar de conta)
  useEffect(() => {
    if (!isReady) return;
    if (!isAuthenticated || !token) {
      setState("idle");
      return;
    }
    let alive = true;
    getMyWaitlist(token)
      .then((ids) => alive && ids.includes(productId) && setState("already"))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [isReady, isAuthenticated, token, productId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isAuthenticated && !/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Coloca um e-mail válido pra gente te avisar.");
      return;
    }
    setState("sending");
    try {
      const { alreadyRegistered } = await joinWaitlist(
        {
          productId,
          email: isAuthenticated ? undefined : email.trim(),
          name: isAuthenticated ? undefined : name.trim() || undefined,
          size: size || null,
        },
        token,
      );
      setState(alreadyRegistered ? "already" : "done");
      if (!alreadyRegistered) onJoined?.();
    } catch (err) {
      setState("idle");
      if (isBackendMissing(err)) setError("O interesse precisa do backend da loja rodando.");
      else if (err instanceof ApiError && err.status === 429) setError("Muitas tentativas seguidas. Tenta de novo daqui a pouco.");
      else if (err instanceof ApiError && err.code === "product_not_awaiting_restock") setError("Boa notícia: esse produto já está à venda! Atualiza a página.");
      else setError(err instanceof ApiError ? err.message : "Não deu pra salvar agora. Tenta de novo?");
    }
  }

  const realSizes = sizes.filter((s) => s !== "Único");

  if (state === "done" || state === "already") {
    return (
      <div className="flex items-start gap-3 border-2 border-black bg-brand-pink/60 p-4 text-sm" role="status" data-testid="interest-done">
        <Check className="mt-0.5 size-5 shrink-0" />
        <p>
          <strong>{state === "done" ? (comingSoon ? "Interesse registrado!" : "Fechado!") : "Seu interesse já está registrado."}</strong>{" "}
          {comingSoon
            ? `Assim que ${productName} lançar, você é avisado${isAuthenticated && user ? ` em ${user.email}` : " por e-mail"} antes de todo mundo.`
            : `Assim que ${productName} voltar, a gente manda um e-mail${isAuthenticated && user ? ` pra ${user.email}` : ""}.`}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 border-2 border-black bg-white p-4 pb-5 shadow-[4px_4px_0_0_#000]" noValidate data-testid="interest-form">
      <p className="flex items-center gap-2 font-sans uppercase ~text-base/lg">
        <BellRing className="size-5 text-brand-plasma" /> {comingSoon ? "Demonstre seu interesse" : "Esgotou - mas volta"}
      </p>
      <p className="text-sm text-zinc-700">
        {comingSoon ? (
          <>
            Essa peça <strong>ainda não está à venda</strong>. Clica em <strong>Tenho interesse</strong>: você é avisado por e-mail antes de todo
            mundo quando ela lançar - e ajuda a gente a decidir quantas fazer de cada tamanho.
          </>
        ) : (
          "Deixa avisado: quando voltar, você recebe um e-mail antes de todo mundo ver na vitrine."
        )}
      </p>

      {isAuthenticated && user ? (
        <p className="text-xs text-zinc-500">
          Vamos usar a sua conta: <strong>{user.email}</strong>
        </p>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seu@email.com"
            autoComplete="email"
            aria-label="Seu e-mail"
            maxLength={254}
            className="h-12 w-full min-w-0 border-2 border-black bg-white px-3 text-base outline-none focus:border-brand-plasma sm:flex-1"
          />
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Seu nome (opcional)"
            autoComplete="name"
            aria-label="Seu nome (opcional)"
            maxLength={120}
            className="h-12 w-full min-w-0 border-2 border-black bg-white px-3 text-base outline-none focus:border-brand-plasma sm:flex-1"
          />
        </div>
      )}

      {controlled ? (
        realSizes.length > 1 && (
          <p className="text-xs text-zinc-500">
            Tamanho: <strong className="text-black">{size || "qualquer um"}</strong>
            {!size && " (escolha acima, se quiser)"}
          </p>
        )
      ) : (
        realSizes.length > 1 && (
          <select
            value={ownSize}
            onChange={(e) => setOwnSize(e.target.value)}
            aria-label="Tamanho (opcional)"
            className="h-12 border-2 border-black bg-white px-3 text-base"
          >
            <option value="">Qualquer tamanho</option>
            {realSizes.map((s) => (
              <option key={s} value={s}>
                Tam. {s}
              </option>
            ))}
          </select>
        )
      )}

      <ShopButton type="submit" size="lg" disabled={state === "sending"} className={clsx("mx-4 mb-2 self-stretch sm:self-start sm:px-8")}>
        <BellRing className="size-5" /> {state === "sending" ? "Salvando…" : comingSoon ? "Tenho interesse" : "Avise-me quando chegar"}
      </ShopButton>
      {error && (
        <p className="text-sm font-bold text-brand-plasma" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
