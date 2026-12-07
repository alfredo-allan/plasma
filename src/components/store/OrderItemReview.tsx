"use client";

import clsx from "clsx";
import { useState, type FormEvent } from "react";
import { CheckCircle2, Pencil, Star } from "lucide-react";
import { ApiError } from "@/lib/apiClient";
import { submitReview, type OwnReview } from "@/lib/backend/reviews";

/**
 * "Avaliar peça" dentro de um pedido ENTREGUE (`/pedido/ID`), logado. A API
 * só aceita de quem recebeu a peça (`purchase_not_verified` senão) e guarda
 * UMA avaliação por produto - avaliar de novo edita a anterior.
 * (A avaliação sem login, por link, fica em `/avaliar/[token]`.)
 */
const LABELS = ["", "Não curti", "Podia ser melhor", "Ok", "Curti", "Curti demais!"];

function Stars({ value, size = "size-4" }: { value: number; size?: string }) {
  return (
    <span className="flex" aria-label={`${value} de 5`}>
      {[1, 2, 3, 4, 5].map((v) => (
        <Star key={v} className={clsx(size, v <= value ? "fill-brand-plasma text-brand-plasma" : "text-zinc-300")} aria-hidden />
      ))}
    </span>
  );
}

export function OrderItemReview({
  slug,
  token,
  existing,
  onSaved,
}: {
  slug: string;
  token: string;
  existing: OwnReview | null;
  onSaved: (review: OwnReview) => void;
}) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(existing?.comment ?? "");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (rating === 0) return setError("Escolha de 1 a 5 estrelas.");
    setError(null);
    setSending(true);
    try {
      const res = await submitReview(slug, rating, comment, token);
      onSaved(res.review);
      setOpen(false);
      setJustSaved(true);
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === "purchase_not_verified"
          ? "Só dá pra avaliar depois que o pedido for entregue."
          : err instanceof ApiError
            ? err.message
            : "Não deu pra enviar agora. Tenta de novo daqui a pouco.",
      );
    } finally {
      setSending(false);
    }
  }

  if (!open) {
    return existing ? (
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
        {justSaved && <CheckCircle2 className="size-4 text-emerald-600" aria-hidden />}
        <span className="text-zinc-600">{justSaved ? "Avaliação publicada:" : "Sua avaliação:"}</span>
        <Stars value={existing.rating} />
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 font-bold underline underline-offset-4 hover:text-brand-plasma">
          <Pencil className="size-3" /> Editar
        </button>
      </div>
    ) : (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1 inline-flex w-fit items-center gap-1.5 border-2 border-black bg-white px-2.5 py-1 text-xs font-bold uppercase tracking-wide hover:bg-black hover:text-white"
      >
        <Star className="size-3.5" /> Avaliar peça
      </button>
    );
  }

  const shown = hover || rating;
  return (
    <form onSubmit={submit} className="mt-2 flex flex-col gap-3 border-2 border-black bg-brand-gray p-3">
      <div className="flex flex-wrap items-center gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((v) => (
          <button
            key={v}
            type="button"
            aria-label={`${v} de 5`}
            aria-pressed={rating === v}
            onMouseEnter={() => setHover(v)}
            onClick={() => setRating(v)}
            className="p-0.5 transition-transform hover:scale-110"
          >
            <Star className={clsx("size-7", v <= shown ? "fill-brand-plasma text-brand-plasma" : "text-zinc-300")} />
          </button>
        ))}
        <span className="ml-1 font-mono text-xs text-zinc-600">{LABELS[shown]}</span>
      </div>
      <textarea
        className="w-full resize-none border-2 border-black bg-white px-3 py-2 text-base outline-none focus:border-brand-plasma"
        rows={3}
        maxLength={1000}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Caimento, tecido, estampa... como ficou? (opcional)"
      />
      {error && <p className="text-xs text-brand-plasma">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={sending} className="border-2 border-black bg-brand-plasma px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-white hover:bg-black disabled:opacity-50">
          {sending ? "Enviando..." : existing ? "Salvar avaliação" : "Publicar avaliação"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="border-2 border-black bg-white px-3 py-1.5 text-xs font-bold uppercase tracking-wide hover:bg-black hover:text-white">
          Cancelar
        </button>
      </div>
    </form>
  );
}
