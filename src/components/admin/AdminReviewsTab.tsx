"use client";

import clsx from "clsx";
import { Eye, EyeOff, Star, Trash2 } from "lucide-react";
import { deleteReview, getAdminReviews, setReviewHidden } from "@/lib/backend/adminReviews";
import { formatDate } from "@/components/store/orderLabels";
import { AdminButton, Empty, LoadError, Loading, Panel, PanelTitle } from "./ui";
import { useAdminData } from "./useAdminData";

/** Aba "Avaliações" - moderar (ocultar/mostrar/remover) */
export function AdminReviewsTab() {
  const { data, error, reload, token } = useAdminData((t) => getAdminReviews(t));
  if (error) return <LoadError error={error} feature="As avaliações" />;
  if (!data) return <Loading />;

  return (
    <Panel>
      <PanelTitle>Avaliações ({data.length})</PanelTitle>
      <p className="border-b border-black/10 px-5 py-2 text-xs text-zinc-500">
        Só quem recebeu o pedido (status &quot;entregue&quot;) consegue avaliar - nota inventada não entra.
      </p>
      {data.length === 0 ? (
        <Empty>Nenhuma avaliação ainda.</Empty>
      ) : (
        <ul>
          {data.map((r) => (
            <li key={r.id} className={clsx("flex flex-wrap gap-4 border-b border-black/10 px-5 py-4 text-sm last:border-b-0", r.isHidden && "opacity-50")}>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2">
                  <span className="flex" aria-label={`${r.rating} de 5`}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className={clsx("size-4", i < r.rating ? "fill-amber-500 text-amber-500" : "text-zinc-300")} />
                    ))}
                  </span>
                  <strong>{r.author}</strong>
                  <span className="text-xs text-zinc-500">· {r.productTitle} · {formatDate(r.createdAt)}</span>
                  {r.isHidden && <span className="text-xs font-bold uppercase">oculta</span>}
                </p>
                {r.comment && <p className="mt-1.5 text-zinc-700">{r.comment}</p>}
              </div>
              <div className="flex items-start gap-2">
                <AdminButton
                  tone="light"
                  onClick={() => token && setReviewHidden(token, r.id, !r.isHidden).then(reload)}
                  aria-label={r.isHidden ? "Mostrar na loja" : "Ocultar da loja"}
                >
                  {r.isHidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                </AdminButton>
                <AdminButton
                  tone="light"
                  onClick={() => token && window.confirm("Remover esta avaliação?") && deleteReview(token, r.id).then(reload)}
                  aria-label="Remover avaliação"
                >
                  <Trash2 className="size-4" />
                </AdminButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
