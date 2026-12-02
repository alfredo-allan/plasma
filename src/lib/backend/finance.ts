import { apiFetch } from "../apiClient";

/** Financeiro do painel - ver `app/admin/finance.py` no plasma-api */

export interface FinanceTotals {
  orders: number;
  units: number;
  productRevenue: number;
  freightCharged: number;
  revenue: number;
  cogs: number;
  fees: number;
  labels: number;
  expenses: number;
  costs: number;
  grossProfit: number;
  netProfit: number;
  netMargin: number | null;
  averageTicket: number;
  siteOrders: number;
  manualSales: number;
  /** desconto dado nas vendas avulsas em relação ao preço do site */
  discounts: number;
}

export interface FinanceMonth {
  month: string; // AAAA-MM
  revenue: number;
  costs: number;
  profit: number;
  orders: number;
}

export interface FinanceProduct {
  id: string;
  title: string;
  price: number;
  unitCost: number | null;
  feeEstimate: number;
  margin: number | null;
  marginPct: number | null;
  stock: number;
  soldUnits: number;
  soldRevenue: number;
  comingSoon: boolean;
  variants: { color: string | null; size: string; stock: number }[];
  /** tamanhos do produto (pra registrar a venda quando o estoque não é por tamanho) */
  sizes: string[];
}

export interface BatchCostLine {
  id?: number;
  category: string;
  categoryLabel?: string;
  description: string | null;
  amount: number;
}

export interface BatchProductLine {
  id?: number;
  productId: string;
  title?: string;
  units: number;
  salePrice: number;
  sold?: number;
}

export interface FinanceBatch {
  id: number;
  name: string;
  producedOn: string;
  notes: string | null;
  costs: BatchCostLine[];
  products: BatchProductLine[];
  totalCost: number;
  units: number;
  unitCost: number | null;
  expectedRevenue: number;
  expectedProfit: number;
  breakEvenUnits: number | null;
  soldUnits: number;
  realizedRevenue: number;
  recoveredPct: number | null;
}

export interface FinanceAlert {
  level: "warning" | "serious" | "critical";
  text: string;
  items: string[];
}

export interface FinanceSummary {
  period: { from: string; to: string };
  totals: FinanceTotals;
  expensesByCategory: { category: string; label: string; amount: number }[];
  paymentMethods: { method: string; orders: number; revenue: number }[];
  months: FinanceMonth[];
  products: FinanceProduct[];
  batches: FinanceBatch[];
  stock: { units: number; cost: number; potentialRevenue: number; potentialProfit: number };
  payback: { invested: number; investedBatches: number; investedExpenses: number; cashIn: number; balance: number; pct: number | null };
  pending: { orders: number; amount: number };
  feeRate: number;
  alerts: FinanceAlert[];
  categories: { costs: Record<string, string>; expenses: Record<string, string> };
}

export interface Expense {
  id: number;
  spentOn: string;
  category: string;
  categoryLabel: string;
  description: string;
  amount: number;
  recurring: boolean;
  endsOn: string | null;
}

export interface BatchInput {
  name: string;
  producedOn: string;
  notes?: string | null;
  costs: { category: string; description: string | null; amount: number | string }[];
  products: { productId: string; units: number; salePrice: number | string }[];
}

export interface ExpenseInput {
  description: string;
  amount: number | string;
  category: string;
  spentOn: string;
  recurring: boolean;
  endsOn?: string | null;
}

export interface ManualSale {
  id: number;
  soldOn: string;
  productId: string;
  productTitle: string;
  color: string | null;
  size: string | null;
  units: number;
  unitPrice: number;
  listPrice: number;
  total: number;
  discount: number;
  channel: string;
  channelLabel: string;
  payment: string;
  paymentLabel: string;
  feeAmount: number;
  shippingCharged: number;
  shippingPaid: number;
  customerName: string | null;
  note: string | null;
  stockDeducted: boolean;
}

export interface ManualSaleInput {
  productId: string;
  color?: string | null;
  size?: string | null;
  units: number;
  unitPrice: string | number;
  soldOn: string;
  channel: string;
  payment: string;
  feeAmount?: string | number;
  shippingCharged?: string | number;
  shippingPaid?: string | number;
  customerName?: string;
  note?: string;
  deductStock: boolean;
}

export function listManualSales(token: string) {
  return apiFetch<{ items: ManualSale[]; channels: Record<string, string>; payments: Record<string, string> }>("/admin/finance/sales", { token });
}
export function createManualSale(token: string, input: ManualSaleInput) {
  return apiFetch<{ sale: ManualSale }>("/admin/finance/sales", { method: "POST", token, body: input });
}
export function deleteManualSale(token: string, id: number) {
  return apiFetch<void>(`/admin/finance/sales/${id}`, { method: "DELETE", token });
}

export function getFinanceSummary(token: string, from: string, to: string) {
  return apiFetch<FinanceSummary>(`/admin/finance/summary?from=${from}&to=${to}`, { token });
}
export function createBatch(token: string, input: BatchInput) {
  return apiFetch<{ id: number }>("/admin/finance/batches", { method: "POST", token, body: input });
}
export function updateBatch(token: string, id: number, input: Partial<BatchInput>) {
  return apiFetch<{ id: number }>(`/admin/finance/batches/${id}`, { method: "PATCH", token, body: input });
}
export function deleteBatch(token: string, id: number) {
  return apiFetch<void>(`/admin/finance/batches/${id}`, { method: "DELETE", token });
}
export function listExpenses(token: string) {
  return apiFetch<{ items: Expense[]; categories: Record<string, string> }>("/admin/finance/expenses", { token });
}
export function createExpense(token: string, input: ExpenseInput) {
  return apiFetch<{ expense: Expense }>("/admin/finance/expenses", { method: "POST", token, body: input });
}
export function updateExpense(token: string, id: number, input: Partial<ExpenseInput>) {
  return apiFetch<{ expense: Expense }>(`/admin/finance/expenses/${id}`, { method: "PATCH", token, body: input });
}
export function deleteExpense(token: string, id: number) {
  return apiFetch<void>(`/admin/finance/expenses/${id}`, { method: "DELETE", token });
}

export const brl = (v: number | null | undefined) =>
  v == null ? "-" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const pct = (v: number | null | undefined) =>
  v == null ? "-" : `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
