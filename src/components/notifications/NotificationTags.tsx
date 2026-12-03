"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CreditCard,
  MessageSquareText,
  Package,
  PackageCheck,
  ShoppingBag,
  Star,
  Truck,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/lib/hooks/useAuth";
import { useSiteNotifications, type TaggedNotification } from "@/lib/hooks/useSiteNotifications";

/*
 * Aviso nativo do site: uma ETIQUETA que sai da lateral direita, logo
 * abaixo do header, colada na borda da tela (right: 0). Clicou -> vai pro
 * pedido (cliente) ou pra aba certa do painel (loja). Depois de alguns
 * segundos ela se recolhe numa etiqueta pequena com o número de avisos,
 * que continua presa na lateral até a pessoa abrir ou dispensar.
 *
 * Os dados vêm de `GET /me/notifications` (+ `/admin/notifications` pra
 * admin) - o mesmo evento que dispara o e-mail cria o aviso.
 */

const ICONS: Record<string, LucideIcon> = {
  recebido: ShoppingBag,
  pago: CreditCard,
  recusado: XCircle,
  separado: Package,
  embalado: PackageCheck,
  enviado: Truck,
  rastreio: Truck,
  entregue: CheckCircle2,
  problema: AlertTriangle,
  cancelado: XCircle,
  etiqueta_cancelada: AlertTriangle,
  avaliacao: Star,
  interesse: MessageSquareText,
};

const SEEN_KEY = "plasma:avisos-vistos";
const COLLAPSE_AFTER_MS = 9000;
const MAX_CARDS = 3;

function readSeen(): Set<string> {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(SEEN_KEY) || "[]") as string[]);
  } catch {
    return new Set();
  }
}

function writeSeen(seen: Set<string>) {
  try {
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-100)));
  } catch {
    /* modo privado / storage cheio - só perde a memória entre páginas */
  }
}

function timeAgo(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const min = Math.round(diff / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}

/** Recorte de etiqueta: ponta à esquerda, reto e colado à direita. */
const TAG_SHAPE = "polygon(18px 0, 100% 0, 100% 100%, 18px 100%, 0 50%)";
/** Contorno preto + sombra deslocada pra baixo/esquerda (como os botões da marca). */
const TAG_OUTLINE =
  "drop-shadow(0 2px 0 #000) drop-shadow(-2px 0 0 #000) drop-shadow(0 -2px 0 #000) drop-shadow(-6px 6px 0 #000)";

export function NotificationTags() {
  const { token, isReady, isAuthenticated, isAdmin } = useAuth();
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const enabled = isReady && isAuthenticated;
  const { items, markRead } = useSiteNotifications(token, enabled, isAdmin);

  const [expanded, setExpanded] = useState(false);
  const [paused, setPaused] = useState(false);
  const seenRef = useRef<Set<string> | null>(null);

  // aviso que a pessoa ainda não viu nesta aba -> abre a etiqueta
  useEffect(() => {
    if (items.length === 0) return;
    if (!seenRef.current) seenRef.current = readSeen();
    const fresh = items.filter((n) => !seenRef.current!.has(n.key));
    if (fresh.length === 0) return;
    fresh.forEach((n) => seenRef.current!.add(n.key));
    writeSeen(seenRef.current);
    setExpanded(true);
  }, [items]);

  // recolhe sozinha (pausa com o mouse/foco em cima)
  useEffect(() => {
    if (!expanded || paused) return;
    const t = window.setTimeout(() => setExpanded(false), COLLAPSE_AFTER_MS);
    return () => window.clearTimeout(t);
  }, [expanded, paused, items.length]);

  const visible = useMemo(() => items.slice(0, MAX_CARDS), [items]);
  const hidden = items.length - visible.length;

  // na tela de login a etiqueta só atrapalharia
  if (!enabled || items.length === 0 || pathname.startsWith("/login")) return null;

  const inAdmin = pathname.startsWith("/admin");

  function open(n: TaggedNotification) {
    markRead([n]);
    setExpanded(false);
    router.push(n.link || "/");
  }

  return (
    <aside
      aria-label="Avisos"
      aria-live="polite"
      className={clsx(
        "pointer-events-none fixed right-0 z-[60] flex flex-col items-end gap-3",
        // logo abaixo do header: no painel o topo é a barra + abas (sticky);
        // na loja o header é fluido (~h-32/48), então o topo acompanha
        inAdmin ? "top-[7.5rem]" : "~top-36/52",
      )}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {expanded ? (
        <>
          {visible.map((n, i) => (
            <TagCard
              key={n.key}
              n={n}
              index={i}
              onOpen={() => open(n)}
              onDismiss={() => markRead([n])}
            />
          ))}
          <div className="pointer-events-auto flex items-center gap-2 pr-3 font-mono text-[11px] uppercase tracking-wider">
            {hidden > 0 && <span className="bg-black px-2 py-1 text-white">+{hidden} avisos</span>}
            {items.length > 1 && (
              <button
                type="button"
                onClick={() => markRead(items)}
                className="border-2 border-black bg-brand-gray px-2 py-1 text-black transition-colors hover:bg-black hover:text-white"
              >
                Marcar todos como lidos
              </button>
            )}
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="border-2 border-black bg-brand-gray px-2 py-1 text-black transition-colors hover:bg-black hover:text-white"
            >
              Recolher
            </button>
          </div>
        </>
      ) : (
        <CollapsedTag count={items.length} admin={items[0]?.audience === "admin"} onClick={() => setExpanded(true)} />
      )}
    </aside>
  );
}

function TagCard({
  n,
  index,
  onOpen,
  onDismiss,
}: {
  n: TaggedNotification;
  index: number;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  const Icon = ICONS[n.kind] ?? Bell;
  const admin = n.audience === "admin";
  const alert = n.kind === "problema" || n.kind === "recusado" || n.kind === "cancelado" || n.kind === "etiqueta_cancelada";
  const cta = admin ? "Abrir no painel" : n.orderId ? "Ver meu pedido" : "Ver";

  return (
    <div
      className="notif-tag-in pointer-events-auto w-[min(22rem,calc(100vw-1.75rem))]"
      style={{ filter: TAG_OUTLINE, animationDelay: `${index * 90}ms` }}
    >
      <div
        className={clsx("relative flex", admin ? "bg-[#1c1b1a] text-white" : "bg-brand-gray text-black")}
        style={{ clipPath: TAG_SHAPE }}
      >
        {/* faixa da etiqueta com o ilhós */}
        <div
          className={clsx(
            "relative flex w-14 shrink-0 flex-col items-center justify-center gap-2 pl-3",
            alert ? "bg-brand-plasma text-white" : admin ? "bg-brand-plasma text-white" : "bg-brand-pink text-black",
          )}
        >
          <span aria-hidden className="absolute left-[22px] top-1/2 size-2.5 -translate-y-1/2 rounded-full border-2 border-black bg-brand-gray" />
          <Icon className="ml-3 size-5" aria-hidden />
        </div>

        <button
          type="button"
          onClick={onOpen}
          className="group min-w-0 flex-1 py-3 pl-3 pr-9 text-left outline-none"
        >
          <span className={clsx("block font-mono text-[10px] uppercase tracking-[0.2em]", admin ? "text-brand-secondary-orange" : "text-black/55")}>
            {admin ? "Loja" : "Plasma"} · {timeAgo(n.createdAt)}
          </span>
          <span className="mt-0.5 block font-sans uppercase leading-tight ~text-sm/base">{n.title}</span>
          <span className={clsx("mt-1 block font-mono text-xs leading-snug", admin ? "text-white/80" : "text-black/75")}>{n.body}</span>
          <span
            className={clsx(
              "mt-2 inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-wider underline-offset-4 group-hover:underline group-focus-visible:underline",
              admin ? "text-white" : "text-brand-plasma",
            )}
          >
            {cta} →
          </span>
        </button>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dispensar aviso"
          className={clsx(
            "absolute right-1.5 top-1.5 grid size-7 place-items-center transition-colors",
            admin ? "text-white/70 hover:bg-white hover:text-black" : "text-black/60 hover:bg-black hover:text-white",
          )}
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}

function CollapsedTag({ count, admin, onClick }: { count: number; admin: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${count} ${count === 1 ? "aviso novo" : "avisos novos"} - abrir`}
      className="notif-tag-in pointer-events-auto transition-transform hover:-translate-x-1"
      style={{ filter: TAG_OUTLINE }}
    >
      <span
        className={clsx("relative flex h-11 items-center gap-2 pl-7 pr-3", admin ? "bg-brand-plasma text-white" : "bg-brand-pink text-black")}
        style={{ clipPath: "polygon(14px 0, 100% 0, 100% 100%, 14px 100%, 0 50%)" }}
      >
        <span aria-hidden className="absolute left-[16px] top-1/2 size-2 -translate-y-1/2 rounded-full border-2 border-black bg-brand-gray" />
        <Bell className="notif-bell size-4" aria-hidden />
        <span className="grid min-w-6 place-items-center bg-black px-1.5 py-0.5 font-mono text-xs font-bold text-white">{count}</span>
      </span>
    </button>
  );
}
