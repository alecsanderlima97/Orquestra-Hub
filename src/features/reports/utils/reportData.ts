import type { AccountPayable } from "@/features/accounts-payable/types/accountPayableTypes";
import type { AccountReceivable } from "@/features/accounts-receivable/types/accountReceivableTypes";
import { parseBRL } from "@/lib/formatters/br";

/**
 * Regras dos relatórios (fonte única para todos os gráficos e totais):
 * - "Pago" usa a data da baixa (paidAt); "A pagar" usa o vencimento.
 * - "Recebido" usa a data do recebimento; "A receber" usa o vencimento.
 * - Contas previstas (despesas fixas futuras, `projected`) só entram na Previsão, nunca nos realizados.
 */

export type EntryKind = "Pago" | "A pagar" | "Recebido" | "A receber";
export type EntryOrigin = "Compras" | "Despesas fixas" | "Outros lançamentos" | "Contas a receber";

export type ReportEntry = {
  amount: number;
  category: string;
  date: Date;
  description: string;
  id: string;
  kind: EntryKind;
  origin: EntryOrigin;
  party: string;
  store: string;
};

/** Aceita "dd/mm/aaaa", "dd/mm/aaaa, hh:mm" e "aaaa-mm-dd". */
export function parseAnyDate(value?: string): Date | null {
  if (!value) return null;
  const br = value.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (br) return new Date(Number(br[3]), Number(br[2]) - 1, Number(br[1]));
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  return null;
}

function payableOrigin(account: AccountPayable): EntryOrigin {
  if (account.fixedExpenseId) return "Despesas fixas";
  if (account.purchaseId) return "Compras";
  return "Outros lançamentos";
}

/** Converte contas a pagar e a receber em lançamentos únicos para filtrar e somar. */
export function buildReportEntries(payables: AccountPayable[], receivables: AccountReceivable[]): ReportEntry[] {
  const entries: ReportEntry[] = [];
  payables.filter((account) => !account.projected).forEach((account) => {
    const paid = account.status === "Pago";
    const date = paid ? parseAnyDate(account.paidAt) || parseAnyDate(account.dueDate) : parseAnyDate(account.dueDate);
    if (!date) return;
    entries.push({
      amount: parseBRL(account.amount),
      category: account.categoryName || "Sem categoria",
      date,
      description: [account.invoiceNumber, account.installment].filter(Boolean).join(" · "),
      id: `ap-${account.id}`,
      kind: paid ? "Pago" : "A pagar",
      origin: payableOrigin(account),
      party: account.supplier,
      store: account.store || "Sem loja",
    });
  });
  receivables.filter((item) => item.status !== "Cancelado").forEach((item) => {
    const received = parseBRL(item.receivedAmount || "R$ 0,00");
    const remaining = item.status === "Recebido" ? 0 : parseBRL(item.remainingAmount || item.amount);
    const base = { category: item.categoryName || "Sem categoria", description: item.description, origin: "Contas a receber" as const, party: item.payerName, store: item.store || "Sem loja" };
    const receivedDate = parseAnyDate(item.receivedDate) || parseAnyDate(item.receivedAt);
    if (received > 0 && receivedDate) entries.push({ ...base, amount: received, date: receivedDate, id: `ar-${item.id}-r`, kind: "Recebido" });
    const due = parseAnyDate(item.dueDate);
    if (remaining > 0 && due) entries.push({ ...base, amount: remaining, date: due, id: `ar-${item.id}-a`, kind: "A receber" });
  });
  return entries;
}

export function inRange(date: Date, start: Date, end: Date) {
  const time = date.getTime();
  return time >= start.getTime() && time <= end.getTime();
}

export function sumBy(entries: ReportEntry[], kind?: EntryKind) {
  return entries.filter((entry) => !kind || entry.kind === kind).reduce((total, entry) => total + entry.amount, 0);
}

/** Ranking por campo (categoria, fornecedor, loja), maior primeiro. */
export function rankBy(entries: ReportEntry[], field: "category" | "party" | "store", limit = 5) {
  const totals = new Map<string, number>();
  entries.forEach((entry) => totals.set(entry[field], (totals.get(entry[field]) || 0) + entry.amount));
  return [...totals.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, limit);
}

export type MonthPoint = { key: string; label: string; aPagar: number; aReceber: number; pago: number; recebido: number };

const shortMonths = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

/** Série mensal entre start e end (inclusive), uma linha por mês. */
export function monthlySeries(entries: ReportEntry[], start: Date, end: Date): MonthPoint[] {
  const points: MonthPoint[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  while (cursor.getTime() <= end.getTime()) {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const monthEntries = entries.filter((entry) => entry.date.getFullYear() === year && entry.date.getMonth() === month);
    points.push({
      aPagar: sumBy(monthEntries, "A pagar"),
      aReceber: sumBy(monthEntries, "A receber"),
      key: `${year}-${String(month + 1).padStart(2, "0")}`,
      label: `${shortMonths[month]}/${String(year).slice(2)}`,
      pago: sumBy(monthEntries, "Pago"),
      recebido: sumBy(monthEntries, "Recebido"),
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return points;
}

export type ForecastBucket = { label: string; days?: number; months?: number; total: number; count: number; fixed: number };

/**
 * Quanto vence em cada faixa de prazo, sem acumular: cada faixa começa onde a anterior termina.
 * Soma contas em aberto e despesas fixas previstas (a parte fixa vem em `fixed`).
 */
export function forecastBuckets(openPayables: AccountPayable[], today: Date): ForecastBucket[] {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const defs: { label: string; days?: number; months?: number }[] = [
    { days: 7, label: "Até 7 dias" }, { days: 15, label: "8 a 15 dias" }, { days: 30, label: "16 a 30 dias" },
    { label: "2º mês", months: 2 }, { label: "3º mês", months: 3 }, { label: "4º mês", months: 4 },
    { label: "5º mês", months: 5 }, { label: "6º mês", months: 6 }, { label: "7º ao 12º mês", months: 12 },
  ];
  const open = openPayables.filter((account) => account.status !== "Pago");
  let from = start.getTime() - 1;
  return defs.map((def) => {
    const end = def.days ? new Date(start.getTime() + def.days * 86400000) : new Date(start.getFullYear(), start.getMonth() + (def.months || 0), start.getDate());
    const lower = from;
    from = end.getTime();
    const items = open.filter((account) => {
      const due = parseAnyDate(account.dueDate)?.getTime();
      return due !== undefined && due > lower && due <= end.getTime();
    });
    return {
      ...def,
      count: items.length,
      fixed: items.filter((item) => item.fixedExpenseId).reduce((total, item) => total + parseBRL(item.amount), 0),
      total: items.reduce((total, item) => total + parseBRL(item.amount), 0),
    };
  });
}

export function percentChange(current: number, previous: number) {
  if (!previous) return current ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

/** Mesmo prazo da previsão, do lado do que entra: saldo em aberto das contas a receber. */
export function receivableBuckets(receivables: AccountReceivable[], today: Date): ForecastBucket[] {
  const open = receivables.filter((item) => item.status !== "Recebido" && item.status !== "Cancelado");
  const asPayables = open.map((item) => ({ amount: item.remainingAmount || item.amount, dueDate: item.dueDate, status: "Aberto" }) as AccountPayable);
  return forecastBuckets(asPayables, today);
}
