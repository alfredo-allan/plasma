import clsx from "clsx";
import { ORDER_STATUS } from "./orderLabels";

export function OrderStatusBadge({ status }: { status: string }) {
  const s = ORDER_STATUS[status] ?? { label: status, className: "bg-zinc-200" };
  return (
    <span className={clsx("inline-block border-2 border-black px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide", s.className)}>
      {s.label}
    </span>
  );
}
