"use client";

import clsx from "clsx";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BellRing,
  Boxes,
  House,
  LayoutGrid,
  ShieldCheck,
  PackageCheck,
  RotateCcw,
  Wallet,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  Plug,
  Shirt,
  Store,
  Users,
} from "lucide-react";
import { useAuth } from "@/lib/hooks/useAuth";
import { Logo } from "@/components/Logo";
import { UserAvatar } from "@/components/auth/UserAvatar";
import { AdminOverviewTab } from "./AdminOverviewTab";
import { AdminOrdersTab } from "./AdminOrdersTab";
import { AdminProductsTab } from "./AdminProductsTab";
import { AdminHomeTab } from "./AdminHomeTab";
import { AdminProductsPageTab } from "./AdminProductsPageTab";
import { AdminAuthNotesTab } from "./AdminAuthNotesTab";
import { AdminExpeditionTab } from "./AdminExpeditionTab";
import { AdminFinanceTab } from "./AdminFinanceTab";
import { getExpedition } from "@/lib/backend/adminOrders";
import { AdminTaskProvider } from "./AdminTask";
import { AdminInventoryTab } from "./AdminInventoryTab";
import { AdminCustomersTab } from "./AdminCustomersTab";
import { AdminReviewsTab } from "./AdminReviewsTab";
import { AdminReturnsTab } from "./AdminReturnsTab";
import { AdminWaitlistTab } from "./AdminWaitlistTab";
import { AdminIntegrationsTab } from "./AdminIntegrationsTab";

const TABS = [
  { id: "resumo", label: "Resumo", icon: LayoutDashboard },
  { id: "pedidos", label: "Pedidos", icon: ClipboardList },
  { id: "expedicao", label: "Expedição", icon: PackageCheck },
  { id: "devolucoes", label: "Devoluções", icon: RotateCcw },
  { id: "financeiro", label: "Financeiro", icon: Wallet },
  { id: "home", label: "Home", icon: House },
  { id: "pagina-produtos", label: "Pág. Produtos", icon: LayoutGrid },
  { id: "notas", label: "Notas", icon: ShieldCheck },
  { id: "produtos", label: "Produtos", icon: Shirt },
  { id: "estoque", label: "Estoque", icon: Boxes },
  { id: "clientes", label: "Clientes", icon: Users },
  { id: "avise-me", label: "Interesse", icon: BellRing },
  { id: "avaliacoes", label: "Avaliações", icon: MessageSquareText },
  { id: "integracoes", label: "Integrações", icon: Plug },
] as const;

type TabId = (typeof TABS)[number]["id"];

/**
 * Painel admin (`/admin?aba=...`). O acesso de verdade já foi barrado no
 * servidor pelo `src/middleware.ts` (cookie assinado) e cada rota
 * `/api/v1/admin/*` do Flask confere `role=admin` de novo. A checagem aqui
 * é só de interface.
 *
 * As abas espelham o admin do Scathon, ligadas ao `plasma-api`. A aba fica
 * na URL - F5 não perde o lugar e dá pra mandar link direto ("abre a aba
 * de pedidos").
 */
export function AdminView() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, isAdmin, isReady, logout, token } = useAuth();
  const tab = (TABS.find((t) => t.id === params.get("aba"))?.id ?? "resumo") as TabId;
  // selo na aba Expedição: pedidos pagos que ainda não saíram (atualiza a cada minuto)
  const [pendingShip, setPendingShip] = useState(0);
  const refreshPending = useCallback(() => {
    if (!token || !isAdmin) return;
    getExpedition(token)
      .then((q) => setPendingShip(q.pending))
      .catch(() => {});
  }, [token, isAdmin]);

  useEffect(() => {
    if (isReady && !isAdmin) router.replace("/login?from=/admin");
  }, [isReady, isAdmin, router]);

  useEffect(() => {
    refreshPending();
    const id = window.setInterval(refreshPending, 60_000);
    return () => window.clearInterval(id);
  }, [refreshPending]);

  if (!isReady || !isAdmin || !user) {
    return <div className="min-h-screen bg-[#1c1b1a]" aria-busy="true" />;
  }

  const go = (id: TabId) => router.replace(id === "resumo" ? "/admin" : `/admin?aba=${id}`, { scroll: false });

  return (
    <div className="min-h-screen bg-brand-gray">
      <header className="sticky top-0 z-30 border-b-2 border-black bg-[#1c1b1a] bg-texture text-white bg-blend-multiply">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
          <Link href="/admin" className="flex items-center gap-3">
            <Logo className="h-7 w-auto sm:h-8" />
            <span className="border border-white/40 px-2 py-0.5 text-[10px] uppercase tracking-[0.25em] text-white/80">Painel</span>
          </Link>
          <div className="ml-auto flex items-center gap-2 sm:gap-4">
            <Link href="/" className="hidden items-center gap-1.5 text-sm text-white/70 hover:text-white sm:flex">
              <Store className="size-4" /> Ver loja
            </Link>
            <span className="flex items-center gap-2">
              <UserAvatar user={user} className="size-8 text-sm" />
              <span className="hidden text-sm md:inline">{user.displayName}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                logout();
                router.replace("/login");
              }}
              className="flex items-center gap-1.5 border-2 border-white/80 px-3 py-1.5 text-sm hover:bg-white hover:text-black"
            >
              <LogOut className="size-4" /> <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>

        {/* abas - rolam na horizontal no celular */}
        <nav aria-label="Seções do painel" className="mx-auto max-w-6xl overflow-x-auto px-4 sm:px-6">
          <ul className="flex gap-1 pb-0">
            {TABS.map(({ id, label, icon: Icon }) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => go(id)}
                  aria-current={tab === id ? "page" : undefined}
                  className={clsx(
                    "flex items-center gap-1.5 whitespace-nowrap border-x-2 border-t-2 px-3.5 py-2 text-sm transition-colors",
                    tab === id ? "border-black bg-brand-gray font-bold text-black" : "border-transparent text-white/70 hover:text-white",
                  )}
                >
                  <Icon className="size-4" /> {label}
                  {id === "expedicao" && pendingShip > 0 && (
                    <span className="ml-1 rounded-full bg-brand-plasma px-1.5 text-xs font-bold text-white" aria-label={`${pendingShip} pedido(s) pago(s) pra expedir`}>
                      {pendingShip}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <AdminTaskProvider>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {tab === "resumo" && <AdminOverviewTab onOpenOrders={() => go("pedidos")} />}
        {tab === "pedidos" && <AdminOrdersTab />}
        {tab === "expedicao" && <AdminExpeditionTab onChanged={refreshPending} />}
        {tab === "devolucoes" && <AdminReturnsTab />}
        {tab === "financeiro" && <AdminFinanceTab />}
        {tab === "home" && <AdminHomeTab />}
        {tab === "pagina-produtos" && <AdminProductsPageTab />}
        {tab === "notas" && <AdminAuthNotesTab />}
        {tab === "produtos" && <AdminProductsTab />}
        {tab === "estoque" && <AdminInventoryTab />}
        {tab === "clientes" && <AdminCustomersTab />}
        {tab === "avise-me" && <AdminWaitlistTab />}
        {tab === "avaliacoes" && <AdminReviewsTab />}
        {tab === "integracoes" && <AdminIntegrationsTab />}
      </main>
      </AdminTaskProvider>
    </div>
  );
}
