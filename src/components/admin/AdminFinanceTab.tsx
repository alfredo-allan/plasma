"use client";

import clsx from "clsx";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, HandCoins, Layers, Pencil, Plus, Receipt, Trash2, TrendingUp, Wallet, X } from "lucide-react";
import {
  brl,
  createBatch,
  createExpense,
  createManualSale,
  deleteBatch,
  deleteManualSale,
  listManualSales,
  type ManualSale,
  deleteExpense,
  getFinanceSummary,
  listExpenses,
  pct,
  updateBatch,
  type BatchInput,
  type Expense,
  type FinanceBatch,
  type FinanceMonth,
  type FinanceSummary,
} from "@/lib/backend/finance";
import { useAuth } from "@/lib/hooks/useAuth";
import { AdminButton, Empty, LoadError, Loading, Panel, PanelTitle, inputClass } from "./ui";
import { useAdminTask } from "./AdminTask";

/**
 * Aba "Financeiro": faturamento, custos, lucro e o que ainda dá pra faturar.
 * Números de venda/taxa/frete vêm do banco; custo de produção (por lote) e
 * despesas da operação são cadastrados aqui mesmo.
 */

// cores validadas (dataviz/validate_palette: CVD ΔE 20, contraste ≥ 3:1)
const C_REVENUE = "#2b6cb0";
const C_COSTS = "#DD3726";

type PeriodId = "mes" | "mes-passado" | "3m" | "ano" | "tudo";
const PERIODS: { id: PeriodId; label: string }[] = [
  { id: "mes", label: "Este mês" },
  { id: "mes-passado", label: "Mês passado" },
  { id: "3m", label: "Últimos 3 meses" },
  { id: "ano", label: "Este ano" },
  { id: "tudo", label: "Desde o início" },
];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function periodRange(id: PeriodId): [string, string] {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (id) {
    case "mes":
      return [iso(new Date(y, m, 1)), iso(now)];
    case "mes-passado":
      return [iso(new Date(y, m - 1, 1)), iso(new Date(y, m, 0))];
    case "3m":
      return [iso(new Date(y, m - 2, 1)), iso(now)];
    case "ano":
      return [iso(new Date(y, 0, 1)), iso(now)];
    default:
      return ["2024-01-01", iso(now)];
  }
}

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]}/${ym.slice(2, 4)}`;

export function AdminFinanceTab() {
  const { token } = useAuth();
  const [period, setPeriod] = useState<PeriodId>("mes");
  const [data, setData] = useState<FinanceSummary | null>(null);
  const [expenses, setExpenses] = useState<Expense[] | null>(null);
  const [sales, setSales] = useState<{ items: ManualSale[]; channels: Record<string, string>; payments: Record<string, string> } | null>(null);
  const [error, setError] = useState<unknown>(null);

  const reload = useCallback(() => {
    if (!token) return;
    const [from, to] = periodRange(period);
    setError(null);
    Promise.all([getFinanceSummary(token, from, to), listExpenses(token), listManualSales(token)])
      .then(([s, e, m]) => {
        setData(s);
        setExpenses(e.items);
        setSales(m);
      })
      .catch(setError);
  }, [token, period]);
  useEffect(reload, [reload]);

  if (error) return <LoadError error={error} feature="O financeiro" />;
  if (!data || !expenses || !sales || !token) return <Loading />;
  const t = data.totals;

  return (
    <div className="flex flex-col gap-6">
      {/* filtros - uma linha só */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Período">
        {PERIODS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPeriod(p.id)}
            aria-pressed={period === p.id}
            className={clsx("border-2 border-black px-3 py-1.5 text-sm font-bold", period === p.id ? "bg-black text-white" : "bg-white hover:bg-brand-pink/60")}
          >
            {p.label}
          </button>
        ))}
        <span className="ml-auto text-xs text-zinc-500">
          {new Date(data.period.from + "T12:00").toLocaleDateString("pt-BR")} a {new Date(data.period.to + "T12:00").toLocaleDateString("pt-BR")}
        </span>
      </div>

      {data.alerts.length > 0 && <Alerts alerts={data.alerts} />}

      {/* números principais */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={<TrendingUp className="size-4" />} label="Faturamento" value={brl(t.revenue)} sub={`${t.siteOrders} pelo site · ${t.manualSales} avulsa(s) · ${t.units} peça(s)`} />
        <Kpi icon={<Receipt className="size-4" />} label="Custos" value={brl(t.costs)} sub="peças + taxas + frete + despesas" />
        <Kpi
          icon={<Wallet className="size-4" />}
          label="Lucro líquido"
          value={brl(t.netProfit)}
          sub={`margem ${pct(t.netMargin)}`}
          tone={t.netProfit < 0 ? "bad" : t.netProfit > 0 ? "good" : undefined}
        />
        <Kpi icon={<Layers className="size-4" />} label="Ticket médio" value={brl(t.averageTicket)} sub={data.pending.orders ? `${data.pending.orders} aguardando pagamento (${brl(data.pending.amount)})` : "nenhum pagamento pendente"} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr,1.3fr]">
        <Waterfall data={data} />
        <MonthlyChart months={data.months} />
      </div>

      <ManualSales data={data} sales={sales} token={token} onChanged={reload} />

      <Payback data={data} />

      <Batches data={data} token={token} onChanged={reload} />

      <ProductsMargin data={data} />

      <Expenses data={data} expenses={expenses} token={token} onChanged={reload} />
    </div>
  );
}

// ---------------------------------------------------------------------------

function Kpi({ icon, label, value, sub, tone }: { icon: React.ReactNode; label: string; value: string; sub: string; tone?: "good" | "bad" }) {
  return (
    <div className={clsx("border-2 border-black bg-white p-4 shadow-[4px_4px_0_#000]", tone === "bad" && "shadow-[4px_4px_0_#DD3726]")}>
      <p className="flex items-center gap-1.5 text-xs uppercase tracking-widest text-zinc-500">
        {icon} {label}
      </p>
      <p className={clsx("mt-1 font-sans ~text-2xl/3xl", tone === "bad" && "text-brand-plasma", tone === "good" && "text-emerald-800")}>{value}</p>
      <p className="mt-1 text-xs text-zinc-500">{sub}</p>
    </div>
  );
}

const ALERT_STYLE = {
  critical: "border-brand-plasma bg-red-50",
  serious: "border-orange-600 bg-orange-50",
  warning: "border-amber-500 bg-amber-50",
} as const;
const ALERT_LABEL = { critical: "Crítico", serious: "Atenção", warning: "Aviso" } as const;

function Alerts({ alerts }: { alerts: FinanceSummary["alerts"] }) {
  return (
    <div className="flex flex-col gap-2">
      {alerts.map((a, i) => (
        <div key={i} className={clsx("flex gap-3 border-2 p-3 text-sm", ALERT_STYLE[a.level])}>
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            <strong>{ALERT_LABEL[a.level]}:</strong> {a.text}
            {a.items.length > 0 && <span className="text-zinc-600"> ({a.items.join(", ")})</span>}
          </p>
        </div>
      ))}
    </div>
  );
}

// ---- para onde foi o dinheiro -------------------------------------------

function Waterfall({ data }: { data: FinanceSummary }) {
  const t = data.totals;
  const showFooter = data.paymentMethods.length > 0 || t.discounts > 0;
  const base = Math.max(t.revenue, 1);
  const rows: { label: string; value: number; sign: "+" | "-" | "=" ; hint?: string }[] = [
    { label: "Venda das peças", value: t.productRevenue, sign: "+" },
    { label: "Frete cobrado do cliente", value: t.freightCharged, sign: "+" },
    { label: "Custo das peças vendidas", value: t.cogs, sign: "-", hint: "pelo custo/peça do lote" },
    { label: "Taxas do Mercado Pago", value: t.fees, sign: "-", hint: "juros do parcelamento é do cliente" },
    { label: "Etiquetas (Melhor Envio)", value: t.labels, sign: "-" },
    { label: "Despesas da operação", value: t.expenses, sign: "-" },
    { label: "Lucro líquido", value: t.netProfit, sign: "=" },
  ];
  return (
    <Panel>
      <PanelTitle>Para onde foi o dinheiro</PanelTitle>
      <ul className="flex flex-col gap-3 p-5">
        {rows.map((r) => (
          <li key={r.label} className={clsx("flex flex-col gap-1", r.sign === "=" && "border-t-2 border-black pt-3")}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className={clsx(r.sign === "=" && "font-bold uppercase")}>
                {r.sign !== "=" && <span className="mr-1 inline-block w-3 font-mono font-bold">{r.sign === "+" ? "+" : "−"}</span>}
                {r.label}
                {r.hint && <span className="ml-1 text-xs text-zinc-500">({r.hint})</span>}
              </span>
              <span className={clsx("font-mono font-bold", r.sign === "=" && r.value < 0 && "text-brand-plasma")}>
                {r.sign === "-" ? `− ${brl(r.value)}` : brl(r.value)}
              </span>
            </div>
            <div className="h-2 bg-zinc-100" aria-hidden>
              <div
                className="h-full rounded-r-[4px]"
                style={{
                  width: `${Math.min(100, (Math.abs(r.value) / base) * 100)}%`,
                  background: r.sign === "-" || (r.sign === "=" && r.value < 0) ? C_COSTS : r.sign === "=" ? "#1c1b1a" : C_REVENUE,
                }}
              />
            </div>
          </li>
        ))}
      </ul>
      {showFooter && (
        <p className="border-t border-black/10 px-5 py-3 text-xs text-zinc-500">
          {data.paymentMethods
            .map((m) => `${m.method === "credito" ? "Cartão" : m.method === "pix" ? "Pix" : m.method === "avulsa" ? "Fora do site" : m.method}: ${m.orders} (${brl(m.revenue)})`)
            .join(" · ")}
          {t.discounts > 0 && <> · Descontos em promoções: {brl(t.discounts)} (já descontado da venda)</>}
        </p>
      )}
    </Panel>
  );
}

// ---- gráfico mensal ------------------------------------------------------

function MonthlyChart({ months }: { months: FinanceMonth[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = 260;
  const pad = { l: 56, r: 12, t: 16, b: 32 };
  const max = Math.max(1, ...months.flatMap((m) => [m.revenue, m.costs]));
  const step = (W - pad.l - pad.r) / Math.max(months.length, 1);
  const barW = Math.min(22, step / 3);
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const hovered = hover != null ? months[hover] : null;

  return (
    <Panel>
      <PanelTitle
        action={
          <span className="flex items-center gap-3 text-xs">
            <span className="flex items-center gap-1">
              <span className="inline-block size-3" style={{ background: C_REVENUE }} /> Faturamento
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block size-3" style={{ background: C_COSTS }} /> Custos
            </span>
          </span>
        }
      >
        Mês a mês
      </PanelTitle>
      <div className="relative p-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Faturamento e custos por mês" onMouseLeave={() => setHover(null)}>
          {ticks.map((v, i) => (
            <g key={i}>
              <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="#e4e4e7" strokeWidth={1} />
              <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize={10} fill="#71717a">
                {v >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}k` : Math.round(v)}
              </text>
            </g>
          ))}
          {months.map((m, i) => {
            const cx = pad.l + step * i + step / 2;
            return (
              <g key={m.month}>
                {hover === i && <rect x={cx - step / 2} y={pad.t} width={step} height={H - pad.t - pad.b} fill="#f4f4f5" />}
                <Bar x={cx - barW - 1} y={y(m.revenue)} w={barW} h={y(0) - y(m.revenue)} fill={C_REVENUE} />
                <Bar x={cx + 1} y={y(m.costs)} w={barW} h={y(0) - y(m.costs)} fill={C_COSTS} />
                <text x={cx} y={H - 10} textAnchor="middle" fontSize={11} fill="#3f3f46">
                  {monthLabel(m.month)}
                </text>
                {/* área de hover maior que a barra */}
                <rect x={cx - step / 2} y={pad.t} width={step} height={H - pad.t} fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0}>
                  <title>{`${monthLabel(m.month)}: faturamento ${brl(m.revenue)}, custos ${brl(m.costs)}, lucro ${brl(m.profit)}`}</title>
                </rect>
              </g>
            );
          })}
          <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="#1c1b1a" strokeWidth={1} />
        </svg>
        {hovered && (
          <div className="pointer-events-none absolute right-4 top-4 border-2 border-black bg-white px-3 py-2 text-xs shadow-[3px_3px_0_#000]">
            <p className="font-bold uppercase">{monthLabel(hovered.month)} · {hovered.orders} pedido(s)</p>
            <p>Faturamento: {brl(hovered.revenue)}</p>
            <p>Custos: {brl(hovered.costs)}</p>
            <p className={clsx("font-bold", hovered.profit < 0 && "text-brand-plasma")}>Lucro: {brl(hovered.profit)}</p>
          </div>
        )}
        <details className="mt-2 text-xs">
          <summary className="cursor-pointer text-zinc-600">Ver em tabela</summary>
          <table className="mt-2 w-full text-left">
            <thead>
              <tr className="border-b border-black/20">
                <th className="py-1">Mês</th>
                <th>Pedidos</th>
                <th>Faturamento</th>
                <th>Custos</th>
                <th>Lucro</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.month} className="border-b border-black/5">
                  <td className="py-1">{monthLabel(m.month)}</td>
                  <td>{m.orders}</td>
                  <td>{brl(m.revenue)}</td>
                  <td>{brl(m.costs)}</td>
                  <td className={clsx(m.profit < 0 && "text-brand-plasma")}>{brl(m.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>
    </Panel>
  );
}

/** barra com a ponta de cima arredondada (4px) e a base reta no eixo */
function Bar({ x, y, w, h, fill }: { x: number; y: number; w: number; h: number; fill: string }) {
  if (h <= 0) return null;
  const r = Math.min(4, h, w / 2);
  return <path d={`M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`} fill={fill} />;
}

// ---- investimento x retorno -----------------------------------------------

function Payback({ data }: { data: FinanceSummary }) {
  const p = data.payback;
  const s = data.stock;
  const progress = Math.min(1, p.pct ?? 0);
  return (
    <Panel>
      <PanelTitle>Investimento x retorno (desde o começo)</PanelTitle>
      <div className="grid gap-5 p-5 lg:grid-cols-2">
        <div className="flex flex-col gap-2 text-sm">
          <div className="flex justify-between">
            <span>Investido em lotes</span>
            <strong className="font-mono">{brl(p.investedBatches)}</strong>
          </div>
          <div className="flex justify-between">
            <span>Despesas da operação</span>
            <strong className="font-mono">{brl(p.investedExpenses)}</strong>
          </div>
          <div className="flex justify-between">
            <span>Voltou pro caixa (vendas − taxas − etiquetas)</span>
            <strong className="font-mono">{brl(p.cashIn)}</strong>
          </div>
          <div className="h-4 border-2 border-black bg-white" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Quanto do investimento já voltou">
            <div className="h-full" style={{ width: `${progress * 100}%`, background: progress >= 1 ? "#166534" : C_REVENUE }} />
          </div>
          <p className={clsx("font-bold", p.balance >= 0 ? "text-emerald-800" : "text-brand-plasma")}>
            {p.invested === 0
              ? "Cadastre um lote pra acompanhar o retorno."
              : p.balance >= 0
                ? `Investimento pago! Já sobrou ${brl(p.balance)}.`
                : `Voltou ${pct(p.pct)} do investido - faltam ${brl(-p.balance)} pra empatar.`}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <Mini label="Peças em estoque" value={String(s.units)} />
          <Mini label="Custo parado no estoque" value={brl(s.cost)} />
          <Mini label="Se vender tudo, fatura" value={brl(s.potentialRevenue)} />
          <Mini label="Lucro esperado do estoque" value={brl(s.potentialProfit)} hint={`já tirando ${pct(data.feeRate)} do Mercado Pago`} />
        </div>
      </div>
    </Panel>
  );
}

function Mini({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="border-2 border-black/80 p-3">
      <p className="text-xs uppercase tracking-wider text-zinc-500">{label}</p>
      <p className="font-mono text-lg font-bold">{value}</p>
      {hint && <p className="text-[11px] text-zinc-500">{hint}</p>}
    </div>
  );
}

// ---- lotes ------------------------------------------------------------------

function Batches({ data, token, onChanged }: { data: FinanceSummary; token: string; onChanged: () => void }) {
  const task = useAdminTask();
  const [editing, setEditing] = useState<FinanceBatch | "new" | null>(null);
  return (
    <Panel>
      <PanelTitle
        action={
          editing === null && (
            <AdminButton tone="red" onClick={() => setEditing("new")}>
              <Plus className="size-4" /> Novo lote
            </AdminButton>
          )
        }
      >
        Lotes de produção
      </PanelTitle>
      {editing !== null && (
        <BatchForm
          data={data}
          batch={editing === "new" ? null : editing}
          token={token}
          onDone={() => {
            setEditing(null);
            onChanged();
          }}
          onCancel={() => setEditing(null)}
        />
      )}
      {data.batches.length === 0 && editing === null ? (
        <Empty>Nenhum lote ainda. Cadastre o Lote 1 (camisetas + DTF) pra ver custo por peça, lucro esperado e quando ele se paga.</Empty>
      ) : (
        <div className="grid gap-4 p-5 lg:grid-cols-2">
          {data.batches.map((b) => (
            <BatchCard
              key={b.id}
              batch={b}
              onEdit={() => setEditing(b)}
              onDelete={() =>
                window.confirm(`Apagar o ${b.name}? Os custos dele saem do cálculo.`) &&
                task
                  .run(`Apagando ${b.name}`, async (tc) => {
                    tc.plan(1);
                    tc.step("Apagando");
                    await deleteBatch(token, b.id);
                    return true;
                  }, { success: "Lote apagado." })
                  .then((ok) => ok && onChanged())
              }
            />
          ))}
        </div>
      )}
    </Panel>
  );
}

function BatchCard({ batch: b, onEdit, onDelete }: { batch: FinanceBatch; onEdit: () => void; onDelete: () => void }) {
  const soldPct = b.units ? b.soldUnits / b.units : 0;
  const paidOff = (b.recoveredPct ?? 0) >= 1;
  return (
    <div className="flex flex-col border-2 border-black bg-[#f3ede2] shadow-[4px_4px_0_#DD3726]">
      <div className="flex items-center justify-between border-b-2 border-black px-4 py-2">
        <p className="font-sans uppercase">{b.name}</p>
        <div className="flex items-center gap-1">
          <span className="mr-2 text-xs text-zinc-500">{new Date(b.producedOn + "T12:00").toLocaleDateString("pt-BR")}</span>
          <button type="button" onClick={onEdit} className="p-1 hover:text-brand-plasma" aria-label={`Editar ${b.name}`}>
            <Pencil className="size-4" />
          </button>
          <button type="button" onClick={onDelete} className="p-1 hover:text-brand-plasma" aria-label={`Apagar ${b.name}`}>
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>
      {/* no formato da anotação do caderno */}
      <div className="flex flex-col gap-1 px-4 py-3 font-mono text-sm">
        {b.costs.map((c) => (
          <p key={c.id} className="flex justify-between">
            <span>{c.description || c.categoryLabel}</span>
            <span>{brl(c.amount)}</span>
          </p>
        ))}
        <p className="flex justify-between border-t border-black/30 pt-1 font-bold">
          <span>Total</span>
          <span>{brl(b.totalCost)}</span>
        </p>
        {b.products.map((p) => (
          <p key={p.id} className="text-xs text-zinc-700">
            {p.title}: {p.units} un × {brl(p.salePrice)} = {brl(p.units * p.salePrice)}
          </p>
        ))}
        <p className="flex justify-between">
          <span>Bruto</span>
          <span>{brl(b.expectedRevenue)}</span>
        </p>
        <p className={clsx("flex justify-between font-bold", b.expectedProfit < 0 ? "text-brand-plasma" : "text-emerald-800")}>
          <span>Lucro esperado</span>
          <span>{brl(b.expectedProfit)}</span>
        </p>
      </div>
      <div className="grid grid-cols-3 border-t-2 border-black text-center text-xs">
        <div className="border-r-2 border-black p-2">
          <p className="text-zinc-500">Custo/peça</p>
          <p className="font-bold">{brl(b.unitCost)}</p>
        </div>
        <div className="border-r-2 border-black p-2">
          <p className="text-zinc-500">Empata na</p>
          <p className="font-bold">{b.breakEvenUnits ? `${b.breakEvenUnits}ª peça` : "-"}</p>
        </div>
        <div className="p-2">
          <p className="text-zinc-500">Vendidas</p>
          <p className="font-bold">
            {b.soldUnits}/{b.units}
          </p>
        </div>
      </div>
      <div className="border-t-2 border-black p-3">
        <div className="h-2 bg-white" aria-hidden>
          <div className="h-full" style={{ width: `${Math.min(100, soldPct * 100)}%`, background: paidOff ? "#166534" : C_REVENUE }} />
        </div>
        <p className="mt-1 text-xs">
          {paidOff ? (
            <strong className="text-emerald-800">✓ Lote pago - daqui pra frente é lucro.</strong>
          ) : (
            <>
              Já voltou {brl(b.realizedRevenue)} ({pct(b.recoveredPct)} do custo)
            </>
          )}
        </p>
      </div>
    </div>
  );
}

type CostRow = { category: string; description: string; amount: string };
type ProdRow = { productId: string; units: string; salePrice: string };

function BatchForm({
  data,
  batch,
  token,
  onDone,
  onCancel,
}: {
  data: FinanceSummary;
  batch: FinanceBatch | null;
  token: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const task = useAdminTask();
  const [name, setName] = useState(batch?.name ?? `Lote ${data.batches.length + 1}`);
  const [producedOn, setProducedOn] = useState(batch?.producedOn ?? iso(new Date()));
  const [notes, setNotes] = useState(batch?.notes ?? "");
  const [costs, setCosts] = useState<CostRow[]>(
    batch?.costs.map((c) => ({ category: c.category, description: c.description ?? "", amount: String(c.amount).replace(".", ",") })) ?? [
      { category: "peca", description: "Camisetas", amount: "" },
      { category: "estampa", description: "DTF", amount: "" },
    ],
  );
  const [prods, setProds] = useState<ProdRow[]>(
    batch?.products.map((p) => ({ productId: p.productId, units: String(p.units), salePrice: String(p.salePrice).replace(".", ",") })) ?? [
      { productId: "", units: "", salePrice: "" },
    ],
  );
  const num = (s: string) => Number(s.replace(/\./g, "").replace(",", ".")) || 0;
  const total = costs.reduce((a, c) => a + num(c.amount), 0);
  const units = prods.reduce((a, p) => a + (parseInt(p.units) || 0), 0);
  const bruto = prods.reduce((a, p) => a + (parseInt(p.units) || 0) * num(p.salePrice), 0);
  const productsById = useMemo(() => Object.fromEntries(data.products.map((p) => [p.id, p])), [data.products]);

  async function save() {
    const input: BatchInput = {
      name,
      producedOn,
      notes,
      costs: costs.filter((c) => num(c.amount) > 0).map((c) => ({ category: c.category, description: c.description || null, amount: c.amount })),
      products: prods.filter((p) => p.productId).map((p) => ({ productId: p.productId, units: parseInt(p.units) || 0, salePrice: p.salePrice })),
    };
    const ok = await task.run(
      batch ? `Salvando ${name}` : `Cadastrando ${name}`,
      async (t) => {
        t.plan(1);
        t.step("Salvando lote");
        if (batch) await updateBatch(token, batch.id, input);
        else await createBatch(token, input);
        return true;
      },
      { success: "Lote salvo - custo por peça atualizado em tudo." },
    );
    if (ok) onDone();
  }

  return (
    <div className="flex flex-col gap-4 border-b-2 border-black bg-brand-pink/20 p-5">
      <div className="flex items-center justify-between">
        <p className="font-bold">{batch ? `Editar ${batch.name}` : "Novo lote"}</p>
        <button type="button" onClick={onCancel} aria-label="Fechar" className="p-1">
          <X className="size-5" />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm font-bold">
          Nome
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold">
          Data
          <input type="date" className={inputClass} value={producedOn} onChange={(e) => setProducedOn(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold">
          Observação
          <input className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder="fornecedor, estampa..." />
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold">Custos do lote</p>
        {costs.map((c, i) => (
          <div key={i} className="grid grid-cols-[1fr,1.2fr,8rem,auto] gap-2">
            <select className={clsx(inputClass, "h-10 py-1 text-sm")} value={c.category} onChange={(e) => setCosts(costs.map((x, j) => (j === i ? { ...x, category: e.target.value } : x)))}>
              {Object.entries(data.categories.costs).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            <input className={clsx(inputClass, "h-10 py-1 text-sm")} value={c.description} placeholder="Descrição" onChange={(e) => setCosts(costs.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} />
            <input className={clsx(inputClass, "h-10 py-1 text-right font-mono text-sm")} value={c.amount} placeholder="R$ 0,00" inputMode="decimal" aria-label="Valor" onChange={(e) => setCosts(costs.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} />
            <button type="button" onClick={() => setCosts(costs.filter((_, j) => j !== i))} className="px-2" aria-label="Remover custo">
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
        <button type="button" className="self-start text-sm font-bold underline" onClick={() => setCosts([...costs, { category: "outros", description: "", amount: "" }])}>
          + custo (frete dos insumos, embalagem, solapa, cédula...)
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold">Peças que saíram do lote</p>
        {prods.map((p, i) => (
          <div key={i} className="grid grid-cols-[1.6fr,6rem,8rem,auto] gap-2">
            <select
              className={clsx(inputClass, "h-10 py-1 text-sm")}
              value={p.productId}
              onChange={(e) => {
                const price = productsById[e.target.value]?.price;
                setProds(prods.map((x, j) => (j === i ? { ...x, productId: e.target.value, salePrice: x.salePrice || (price ? String(price).replace(".", ",") : "") } : x)));
              }}
            >
              <option value="">Escolha o produto…</option>
              {data.products.map((pr) => (
                <option key={pr.id} value={pr.id}>
                  {pr.title}
                </option>
              ))}
            </select>
            <input className={clsx(inputClass, "h-10 py-1 text-sm")} value={p.units} placeholder="un" inputMode="numeric" aria-label="Unidades" onChange={(e) => setProds(prods.map((x, j) => (j === i ? { ...x, units: e.target.value.replace(/\D/g, "") } : x)))} />
            <input className={clsx(inputClass, "h-10 py-1 text-right font-mono text-sm")} value={p.salePrice} placeholder="preço" inputMode="decimal" aria-label="Preço de venda" onChange={(e) => setProds(prods.map((x, j) => (j === i ? { ...x, salePrice: e.target.value } : x)))} />
            <button type="button" onClick={() => setProds(prods.filter((_, j) => j !== i))} className="px-2" aria-label="Remover peça">
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
        <button type="button" className="self-start text-sm font-bold underline" onClick={() => setProds([...prods, { productId: "", units: "", salePrice: "" }])}>
          + produto
        </button>
      </div>

      {/* prévia ao vivo, igual à anotação */}
      <div className="grid grid-cols-2 gap-2 border-2 border-black bg-white p-3 font-mono text-sm sm:grid-cols-4">
        <p>Total: <strong>{brl(total)}</strong></p>
        <p>Custo/peça: <strong>{units ? brl(total / units) : "-"}</strong></p>
        <p>Bruto: <strong>{brl(bruto)}</strong></p>
        <p className={clsx(bruto - total < 0 ? "text-brand-plasma" : "text-emerald-800")}>
          Lucro: <strong>{brl(bruto - total)}</strong>
        </p>
      </div>
      <div className="flex gap-2">
        <AdminButton tone="red" onClick={save} disabled={!name || total <= 0 || units <= 0}>
          Salvar lote
        </AdminButton>
        <AdminButton tone="light" onClick={onCancel}>
          Cancelar
        </AdminButton>
      </div>
    </div>
  );
}

// ---- margem por produto -------------------------------------------------------

function ProductsMargin({ data }: { data: FinanceSummary }) {
  const rows = data.products.filter((p) => !p.comingSoon || p.unitCost != null || p.stock > 0);
  return (
    <Panel>
      <PanelTitle>Margem por peça</PanelTitle>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b-2 border-black text-xs uppercase tracking-wider text-zinc-500">
              <th className="px-5 py-2">Produto</th>
              <th className="py-2 text-right">Preço</th>
              <th className="py-2 text-right">Custo/peça</th>
              <th className="py-2 text-right">Taxa MP</th>
              <th className="py-2 text-right">Sobra/peça</th>
              <th className="py-2 text-right">Margem</th>
              <th className="py-2 text-right">Estoque</th>
              <th className="px-5 py-2 text-right">Vendidas*</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="border-b border-black/10">
                <td className="px-5 py-2 font-bold">{p.title}</td>
                <td className="py-2 text-right font-mono">{brl(p.price)}</td>
                <td className="py-2 text-right font-mono">{p.unitCost == null ? <span className="text-amber-700">sem lote</span> : brl(p.unitCost)}</td>
                <td className="py-2 text-right font-mono text-zinc-500">{brl(p.feeEstimate)}</td>
                <td className={clsx("py-2 text-right font-mono font-bold", p.margin != null && p.margin <= 0 && "text-brand-plasma")}>{brl(p.margin)}</td>
                <td className="py-2 text-right">
                  {p.marginPct != null && (
                    <span className={clsx("px-1.5 py-0.5 text-xs font-bold", p.marginPct <= 0 ? "bg-brand-plasma text-white" : p.marginPct < 0.3 ? "bg-amber-200" : "bg-emerald-100 text-emerald-900")}>
                      {pct(p.marginPct)}
                    </span>
                  )}
                </td>
                <td className="py-2 text-right">{p.stock}</td>
                <td className="px-5 py-2 text-right">{p.soldUnits}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="px-5 py-3 text-xs text-zinc-500">* no período escolhido. Taxa MP estimada em {pct(data.feeRate)} do preço; nos pedidos reais o painel usa a taxa que o Mercado Pago de fato cobrou.</p>
    </Panel>
  );
}

// ---- despesas ------------------------------------------------------------------

const EXPENSE_PRESETS = [
  { label: "VPS", description: "VPS (API)", category: "infra", recurring: true },
  { label: "Domínio", description: "Domínio .com.br (anual)", category: "infra", recurring: false },
  { label: "E-mail corporativo", description: "E-mail corporativo", category: "infra", recurring: true },
  { label: "Tráfego pago", description: "Anúncios", category: "marketing", recurring: false },
  { label: "Sacos/embalagem", description: "Sacos de envio", category: "embalagem", recurring: false },
];

function Expenses({ data, expenses, token, onChanged }: { data: FinanceSummary; expenses: Expense[]; token: string; onChanged: () => void }) {
  const task = useAdminTask();
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("infra");
  const [spentOn, setSpentOn] = useState(iso(new Date()));
  const [recurring, setRecurring] = useState(false);
  const monthly = expenses.filter((e) => e.recurring && (!e.endsOn || e.endsOn >= iso(new Date()))).reduce((a, e) => a + e.amount, 0);

  async function add() {
    const ok = await task.run(
      "Salvando despesa",
      async (t) => {
        t.plan(1);
        t.step("Salvando");
        await createExpense(token, { description, amount, category, spentOn, recurring });
        return true;
      },
      { success: "Despesa lançada." },
    );
    if (ok) {
      setDescription("");
      setAmount("");
      onChanged();
    }
  }

  return (
    <Panel>
      <PanelTitle action={<span className="text-xs text-zinc-500">Fixo por mês hoje: <strong className="text-black">{brl(monthly)}</strong></span>}>
        Despesas da operação
      </PanelTitle>
      <div className="flex flex-col gap-3 border-b-2 border-black p-5">
        <div className="flex flex-wrap gap-2">
          {EXPENSE_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className="border-2 border-black bg-white px-2.5 py-1 text-xs font-bold hover:bg-brand-pink/60"
              onClick={() => {
                setDescription(p.description);
                setCategory(p.category);
                setRecurring(p.recurring);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-[1.5fr,1fr,8rem,9rem]">
          <input className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descrição" maxLength={120} aria-label="Descrição da despesa" />
          <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Categoria">
            {Object.entries(data.categories.expenses).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
          <input className={clsx(inputClass, "text-right font-mono")} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="R$ 0,00" inputMode="decimal" aria-label="Valor da despesa" />
          <input type="date" className={inputClass} value={spentOn} onChange={(e) => setSpentOn(e.target.value)} aria-label="Data" />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={recurring} onChange={(e) => setRecurring(e.target.checked)} className="size-4 accent-brand-plasma" />
            Repete todo mês
          </label>
          <AdminButton tone="red" onClick={add} disabled={!description.trim() || !amount.trim()}>
            <Plus className="size-4" /> Lançar despesa
          </AdminButton>
        </div>
      </div>
      {expenses.length === 0 ? (
        <Empty>Nenhuma despesa lançada. Comece pela VPS, domínio e e-mail.</Empty>
      ) : (
        <ul>
          {expenses.map((e) => (
            <li key={e.id} className="flex items-center gap-3 border-b border-black/10 px-5 py-2.5 text-sm last:border-b-0">
              <span className="w-24 shrink-0 text-xs text-zinc-500">{new Date(e.spentOn + "T12:00").toLocaleDateString("pt-BR")}</span>
              <span className="flex-1">
                <strong>{e.description}</strong> <span className="text-xs text-zinc-500">· {e.categoryLabel}</span>
                {e.recurring && <span className="ml-2 bg-black px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">mensal</span>}
              </span>
              <span className="font-mono font-bold">{brl(e.amount)}</span>
              <button
                type="button"
                className="p-1 hover:text-brand-plasma"
                aria-label={`Apagar ${e.description}`}
                onClick={() =>
                  window.confirm(`Apagar "${e.description}"?`) &&
                  task
                    .run("Apagando despesa", async (t) => {
                      t.plan(1);
                      t.step("Apagando");
                      await deleteExpense(token, e.id);
                      return true;
                    }, { success: "Despesa apagada." })
                    .then((ok) => ok && onChanged())
                }
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

// ---- vendas avulsas (fora do site) -------------------------------------------

function ManualSales({
  data,
  sales,
  token,
  onChanged,
}: {
  data: FinanceSummary;
  sales: { items: ManualSale[]; channels: Record<string, string>; payments: Record<string, string> };
  token: string;
  onChanged: () => void;
}) {
  const task = useAdminTask();
  const sellable = data.products.filter((p) => !p.comingSoon);
  const [productId, setProductId] = useState(sellable[0]?.id ?? "");
  const [variant, setVariant] = useState("");
  const [units, setUnits] = useState("1");
  const [unitPrice, setUnitPrice] = useState("");
  const [soldOn, setSoldOn] = useState(iso(new Date()));
  const [channel, setChannel] = useState("promocao");
  const [payment, setPayment] = useState("pix");
  const [fee, setFee] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [note, setNote] = useState("");
  const [deductStock, setDeductStock] = useState(true);

  const product = data.products.find((p) => p.id === productId);
  const variants = product?.variants ?? [];
  const num = (v: string) => Number(v.replace(/\./g, "").replace(",", ".")) || 0;
  const qty = parseInt(units) || 0;
  const total = qty * num(unitPrice);
  const discount = product ? Math.max(0, (product.price - num(unitPrice)) * qty) : 0;
  const profit = product?.unitCost != null ? total - product.unitCost * qty - num(fee) : null;
  const needsVariant = deductStock && variants.length > 0 && !variant;

  async function add() {
    const [color, size] = variant ? variant.split("|") : [null, null];
    const ok = await task.run(
      "Lançando venda avulsa",
      async (t) => {
        t.plan(1);
        t.step("Salvando venda e recalculando");
        await createManualSale(token, {
          productId,
          color: color || null,
          size: size || null,
          units: qty,
          unitPrice,
          soldOn,
          channel,
          payment,
          feeAmount: fee,
          customerName,
          note,
          deductStock,
        });
        return true;
      },
      { success: deductStock ? "Venda lançada e estoque atualizado." : "Venda lançada." },
    );
    if (ok) {
      setUnitPrice("");
      setCustomerName("");
      setNote("");
      setFee("");
      onChanged();
    }
  }

  return (
    <Panel>
      <PanelTitle action={<span className="text-xs text-zinc-500">vendas em mão, direct, promoção, evento</span>}>
        <span className="flex items-center gap-2">
          <HandCoins className="size-5 text-brand-plasma" /> Vendas fora do site
        </span>
      </PanelTitle>
      <div className="flex flex-col gap-3 border-b-2 border-black p-5">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1.6fr,1fr,5rem,8rem,9rem]">
          <label className="flex flex-col gap-1 text-xs font-bold">
            Produto
            <select
              className={inputClass}
              value={productId}
              onChange={(e) => {
                setProductId(e.target.value);
                setVariant("");
              }}
            >
              {sellable.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({brl(p.price)} no site)
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold">
            Cor / tamanho
            <select
              className={clsx(inputClass, needsVariant && "border-brand-plasma")}
              value={variant}
              onChange={(e) => setVariant(e.target.value)}
              disabled={!variants.length && !product?.sizes.length}
            >
              <option value="">{variants.length ? "Escolha…" : product?.sizes.length ? "Tamanho (opcional)" : "sem variação"}</option>
              {variants.length
                ? variants.map((v) => (
                    <option key={`${v.color}|${v.size}`} value={`${v.color ?? ""}|${v.size}`}>
                      {[v.color, v.size].filter(Boolean).join(" · ")} ({v.stock} em estoque)
                    </option>
                  ))
                : product?.sizes.map((size) => (
                    <option key={size} value={`|${size}`}>
                      {size}
                    </option>
                  ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold">
            Qtd.
            <input className={inputClass} value={units} onChange={(e) => setUnits(e.target.value.replace(/\D/g, ""))} inputMode="numeric" />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold">
            Preço por peça
            <input className={clsx(inputClass, "text-right font-mono")} value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} placeholder="80,00" inputMode="decimal" aria-label="Preço por peça" />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold">
            Data
            <input type="date" className={inputClass} value={soldOn} onChange={(e) => setSoldOn(e.target.value)} />
          </label>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr,1fr,8rem,1fr,1.4fr]">
          <label className="flex flex-col gap-1 text-xs font-bold">
            Onde vendeu
            <select className={inputClass} value={channel} onChange={(e) => setChannel(e.target.value)}>
              {Object.entries(sales.channels).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold">
            Pagamento
            <select className={inputClass} value={payment} onChange={(e) => setPayment(e.target.value)}>
              {Object.entries(sales.payments).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold">
            Taxa paga
            <input className={clsx(inputClass, "text-right font-mono")} value={fee} onChange={(e) => setFee(e.target.value)} placeholder="0,00" inputMode="decimal" title="maquininha, plataforma..." />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold">
            Cliente (opcional)
            <input className={inputClass} value={customerName} onChange={(e) => setCustomerName(e.target.value)} maxLength={120} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold">
            Observação
            <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="promo de lançamento" />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={deductStock} onChange={(e) => setDeductStock(e.target.checked)} className="size-4 accent-brand-plasma" />
            Dar baixa no estoque
          </label>
          {total > 0 && (
            <p className="font-mono text-sm">
              Total {brl(total)}
              {discount > 0 && <span className="text-amber-700"> · desconto {brl(discount)}</span>}
              {profit != null && <span className={clsx(profit < 0 ? "text-brand-plasma" : "text-emerald-800")}> · lucro {brl(profit)}</span>}
            </p>
          )}
          <AdminButton tone="red" className="ml-auto" onClick={add} disabled={!productId || qty <= 0 || num(unitPrice) <= 0 || needsVariant}>
            <Plus className="size-4" /> Lançar venda
          </AdminButton>
        </div>
      </div>
      {sales.items.length === 0 ? (
        <Empty>Nenhuma venda fora do site lançada. Lance aqui as promoções do começo (ex.: camiseta a R$ 80) que o painel recalcula tudo.</Empty>
      ) : (
        <ul>
          {sales.items.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 border-b border-black/10 px-5 py-2.5 text-sm last:border-b-0">
              <span className="w-24 shrink-0 text-xs text-zinc-500">{new Date(m.soldOn + "T12:00").toLocaleDateString("pt-BR")}</span>
              <span className="min-w-0 flex-1">
                <strong>
                  {m.units}× {m.productTitle}
                </strong>{" "}
                <span className="text-xs text-zinc-500">
                  {[m.color, m.size].filter(Boolean).join(" · ")} · {m.channelLabel} · {m.paymentLabel}
                  {m.customerName && ` · ${m.customerName}`}
                  {m.note && ` · ${m.note}`}
                </span>
                {m.discount > 0 && <span className="ml-2 bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold uppercase">promo −{brl(m.discount)}</span>}
                {m.stockDeducted && <span className="ml-1 bg-black px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">baixou estoque</span>}
              </span>
              <span className="font-mono">
                {brl(m.unitPrice)} <span className="text-xs text-zinc-500">/peça</span>
              </span>
              <span className="w-24 text-right font-mono font-bold">{brl(m.total)}</span>
              <button
                type="button"
                className="p-1 hover:text-brand-plasma"
                aria-label={`Apagar venda de ${m.productTitle}`}
                onClick={() =>
                  window.confirm(`Apagar essa venda?${m.stockDeducted ? " As peças voltam pro estoque." : ""}`) &&
                  task
                    .run("Apagando venda", async (t) => {
                      t.plan(1);
                      t.step("Apagando e recalculando");
                      await deleteManualSale(token, m.id);
                      return true;
                    }, { success: "Venda apagada." })
                    .then((ok) => ok && onChanged())
                }
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
