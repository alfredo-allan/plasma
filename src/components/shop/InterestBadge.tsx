import clsx from "clsx";
import { BellRing } from "lucide-react";

type Props = {
  /** Texto principal (ex.: "Em breve") - vem do painel na home */
  label?: string;
  /** Linha de chamada embaixo; `null` esconde */
  cta?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
};

/**
 * Selo de PRÉ-LANÇAMENTO: deixa explícito que a peça ainda não está à venda
 * e que o caminho é "Tenho interesse" (lista de espera). O mesmo selo
 * aparece no card de categoria e no carrossel da home (ligado no painel),
 * no card do produto e na página do produto - o cliente reconhece de
 * relance em qualquer lugar.
 */
export function InterestBadge({ label = "Em breve", cta = "Tenho interesse", size = "md", className }: Props) {
  return (
    <span
      className={clsx(
        "inline-flex -rotate-2 flex-col items-start border-2 border-black bg-black font-sans uppercase leading-none text-white shadow-[3px_3px_0_0_#DD3726]",
        size === "sm" && "gap-0.5 px-2 py-1",
        size === "md" && "gap-1 px-3 py-1.5",
        size === "lg" && "gap-1 px-4 py-2",
        className,
      )}
    >
      <span className={clsx("flex items-center gap-1.5 font-bold tracking-wide", size === "sm" ? "text-[11px]" : size === "md" ? "text-sm" : "text-base")}>
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full rounded-full bg-brand-plasma opacity-75 motion-safe:animate-ping" />
          <span className="relative inline-flex size-2 rounded-full bg-brand-plasma" />
        </span>
        {label}
      </span>
      {cta && (
        <span className={clsx("flex items-center gap-1 font-semibold normal-case tracking-normal text-brand-pink", size === "sm" ? "text-[10px]" : "text-xs")}>
          <BellRing className={size === "sm" ? "size-3" : "size-3.5"} aria-hidden /> {cta}
        </span>
      )}
    </span>
  );
}
