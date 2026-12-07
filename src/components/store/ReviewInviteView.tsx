"use client";

import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Camera, CheckCircle2, Star } from "lucide-react";
import { ApiError, getReviewInvite, submitReviewInvite, type ReviewInviteInfo } from "@/lib/backend/reviews";
import { ShopButton } from "@/components/shop/ShopButton";

/**
 * `/avaliar/[token]` - o link SEM LOGIN que a loja manda (aba Avaliações do
 * painel). O token na URL é a autorização; vale uma vez só. Nota +
 * comentário obrigatórios; Instagram e foto opcionais. No convite "por
 * produto" (cliente sem cadastro) pede também o nome.
 */
const LABELS = ["", "Não curti", "Podia ser melhor", "Ok", "Curti", "Curti demais!"];
const field = "w-full border-2 border-black bg-white px-3 py-2.5 text-base outline-none focus:border-brand-plasma";
const label = "text-xs font-bold uppercase tracking-wide";

export function ReviewInviteView({ token }: { token: string }) {
  const [invite, setInvite] = useState<ReviewInviteInfo | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [name, setName] = useState("");
  const [instagram, setInstagram] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    getReviewInvite(token)
      .then(setInvite)
      .catch((err) => setLoadError(err instanceof ApiError ? err.message : "Não deu pra abrir esse link agora. Tenta de novo daqui a pouco."));
  }, [token]);

  useEffect(() => {
    if (!photo) return setPreview(null);
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const needsName = invite?.requiresName ?? false;
  const canSend = rating > 0 && comment.trim().length > 0 && (!needsName || name.trim().length > 0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!canSend) return;
    setError(null);
    setSending(true);
    try {
      await submitReviewInvite(token, {
        rating,
        comment: comment.trim(),
        instagramHandle: instagram.trim() || undefined,
        photo,
        name: needsName ? name.trim() : undefined,
      });
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não deu pra enviar agora. Tenta de novo daqui a pouco.");
    } finally {
      setSending(false);
    }
  }

  if (loadError) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
        <p className="font-sans uppercase ~text-xl/2xl">Link indisponível</p>
        <p className="text-zinc-600">{loadError}</p>
        <Link href="/produtos" className="font-bold underline underline-offset-4 hover:text-brand-plasma">
          Ver a loja
        </Link>
      </div>
    );
  }

  if (!invite) return <p className="py-16 text-center text-zinc-500">Carregando...</p>;

  if (done) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
        <CheckCircle2 className="size-14 text-emerald-600" aria-hidden />
        <p className="font-sans uppercase ~text-2xl/3xl">Valeu demais!</p>
        <p className="text-zinc-600">Sua avaliação da {invite.productTitle} já está na loja. É isso que ajuda quem tá na dúvida.</p>
        <Link href={`/produtos/${invite.productSlug}`}>
          <ShopButton>Ver a peça</ShopButton>
        </Link>
      </div>
    );
  }

  const shown = hover || rating;

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 pb-10">
      <div className="flex items-center gap-4 border-2 border-black bg-brand-gray p-4 [box-shadow:6px_6px_0_#000]">
        {invite.productImageUrl && (
          <Image src={invite.productImageUrl} alt={invite.productTitle} width={88} height={88} unoptimized className="size-20 shrink-0 border-2 border-black object-cover" />
        )}
        <div className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-zinc-500">Avaliar peça</p>
          <h1 className="font-sans uppercase leading-tight ~text-xl/3xl">{invite.productTitle}</h1>
          {invite.orderId && <p className="mt-1 font-mono text-xs text-zinc-500">Pedido {invite.orderId}</p>}
        </div>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-5">
        {needsName && (
          <label className="flex flex-col gap-1.5">
            <span className={label}>Seu nome</span>
            <input className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="Como quer aparecer na avaliação" autoComplete="name" required />
          </label>
        )}

        <fieldset className="flex flex-col gap-1.5">
          <legend className={clsx(label, "mb-1.5")}>Sua nota</legend>
          <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((v) => (
              <button
                key={v}
                type="button"
                aria-label={`${v} de 5`}
                aria-pressed={rating === v}
                onMouseEnter={() => setHover(v)}
                onClick={() => setRating(v)}
                className="p-1 transition-transform hover:scale-110"
              >
                <Star className={clsx("size-9", v <= shown ? "fill-brand-plasma text-brand-plasma" : "text-zinc-300")} />
              </button>
            ))}
            <span className="ml-2 font-mono text-sm text-zinc-600">{LABELS[shown]}</span>
          </div>
        </fieldset>

        <label className="flex flex-col gap-1.5">
          <span className={label}>Seu comentário</span>
          <textarea className={clsx(field, "resize-none")} rows={4} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Caimento, tecido, estampa... como ficou?" required />
          <span className="self-end font-mono text-xs text-zinc-500">{comment.length}/1000</span>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className={label}>Instagram (opcional)</span>
          <input className={field} value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@seu.perfil" autoCapitalize="none" />
        </label>

        <div className="flex flex-col gap-1.5">
          <span className={label}>Foto usando a peça (opcional)</span>
          <div className="flex items-center gap-3">
            {preview && <Image src={preview} alt="Sua foto" width={72} height={72} unoptimized className="size-16 border-2 border-black object-cover" />}
            <label className="inline-flex cursor-pointer items-center gap-2 border-2 border-black bg-white px-3 py-2 text-sm font-bold hover:bg-black hover:text-white">
              <Camera className="size-4" /> {photo ? "Trocar foto" : "Adicionar foto"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e: ChangeEvent<HTMLInputElement>) => setPhoto(e.target.files?.[0] ?? null)} />
            </label>
          </div>
        </div>

        {error && <p className="border-2 border-brand-plasma p-3 text-sm text-brand-plasma">{error}</p>}

        <ShopButton type="submit" size="lg" disabled={!canSend || sending}>
          {sending ? "Enviando..." : "Publicar avaliação"}
        </ShopButton>
        <p className="text-center text-xs text-zinc-500">O link vale uma vez só. Nota e comentário são obrigatórios.</p>
      </form>
    </div>
  );
}
