import clsx from "clsx";
import { Check } from "lucide-react";
import type { OrderDetail } from "@/lib/backend/orders";

function when(iso: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/** Acompanhamento do pedido: recebido -> pago -> separado -> embalado -> a caminho -> entregue */
export function OrderTimeline({ steps, trackingCode }: { steps: NonNullable<OrderDetail["timeline"]>; trackingCode?: string | null }) {
  const current = steps.findIndex((s) => !s.done);
  return (
    <ol className="flex flex-col border-2 border-black bg-white sm:flex-row" aria-label="Acompanhamento do pedido">
      {steps.map((s, i) => {
        const isCurrent = i === current;
        const cancelled = s.key === "cancelado";
        return (
          <li
            key={s.key}
            aria-current={isCurrent ? "step" : undefined}
            className={clsx(
              "flex flex-1 items-start gap-2 border-b-2 border-black p-3 text-sm last:border-b-0 sm:border-b-0 sm:border-r-2 sm:last:border-r-0",
              s.done && !cancelled && "bg-emerald-50",
              cancelled && "bg-red-50",
              isCurrent && "bg-brand-pink/40",
            )}
          >
            <span
              className={clsx(
                "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-black text-[10px] font-bold",
                s.done ? (cancelled ? "bg-brand-plasma text-white" : "bg-emerald-700 text-white") : "bg-white",
              )}
            >
              {s.done ? <Check className="size-3" /> : i + 1}
            </span>
            <span className="flex flex-col">
              <span className={clsx("font-bold leading-tight", !s.done && !isCurrent && "text-zinc-400")}>{s.label}</span>
              {when(s.at) && <span className="text-xs text-zinc-500">{when(s.at)}</span>}
              {isCurrent && <span className="text-xs text-zinc-600">em andamento</span>}
              {s.key === "enviado" && s.done && trackingCode && <span className="text-xs">Rastreio: <strong>{trackingCode}</strong></span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
