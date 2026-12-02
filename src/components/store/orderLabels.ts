/** Textos e cores dos status de pedido/pagamento (Flask: `app/models/order.py`, `payment.py`). */
export const ORDER_STATUS: Record<string, { label: string; className: string }> = {
  processando: { label: "Processando", className: "bg-amber-300 text-black" },
  "a caminho": { label: "A caminho", className: "bg-sky-300 text-black" },
  entregue: { label: "Entregue", className: "bg-lime-300 text-black" },
  cancelado: { label: "Cancelado", className: "bg-zinc-300 text-zinc-700" },
};

export const PAYMENT_STATUS: Record<string, string> = {
  pending: "Aguardando pagamento",
  approved: "Pagamento aprovado",
  rejected: "Pagamento recusado",
  refunded: "Pagamento estornado",
};

export const PAYMENT_METHOD: Record<string, string> = {
  pix: "PIX",
  credito: "Cartão de crédito",
  boleto: "Boleto",
};

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
}
