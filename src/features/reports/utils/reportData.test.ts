import { describe, expect, it } from "vitest";
import type { AccountPayable } from "@/features/accounts-payable/types/accountPayableTypes";
import type { AccountReceivable } from "@/features/accounts-receivable/types/accountReceivableTypes";
import { buildReportEntries, forecastBuckets, monthlySeries, parseAnyDate, percentChange, rankBy, sumBy } from "./reportData";

const ap = (over: Partial<AccountPayable>): AccountPayable => ({ amount: "R$ 100,00", dueDate: "10/01/2026", id: Math.random().toString(), installment: "1/1", status: "Aberto", store: "Loja A", supplier: "Fornecedor X", ...over }) as AccountPayable;

describe("parseAnyDate", () => {
  it("aceita formatos do sistema", () => {
    expect(parseAnyDate("05/01/2026, 14:30")?.getDate()).toBe(5);
    expect(parseAnyDate("2026-01-05")?.getMonth()).toBe(0);
    expect(parseAnyDate("")).toBeNull();
  });
});

describe("buildReportEntries", () => {
  it("usa data da baixa para pago, vencimento para a pagar e ignora previstas", () => {
    const entries = buildReportEntries([
      ap({ dueDate: "20/12/2025", paidAt: "03/01/2026, 10:00", status: "Pago" }),
      ap({ dueDate: "15/01/2026", fixedExpenseId: "f1" }),
      ap({ dueDate: "15/02/2026", projected: true }),
    ], []);
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({ kind: "Pago", origin: "Outros lançamentos" });
    expect(entries[0].date.getMonth()).toBe(0);
    expect(entries[1]).toMatchObject({ kind: "A pagar", origin: "Despesas fixas" });
  });

  it("divide conta a receber parcial em recebido e a receber", () => {
    const receivable = { amount: "R$ 300,00", description: "Venda", dueDate: "20/01/2026", id: "r1", installment: "1/1", payerName: "Cliente", receivedAmount: "R$ 100,00", receivedDate: "10/01/2026", remainingAmount: "R$ 200,00", status: "Recebido parcialmente", store: "Loja A" } as AccountReceivable;
    const entries = buildReportEntries([], [receivable]);
    expect(sumBy(entries, "Recebido")).toBe(100);
    expect(sumBy(entries, "A receber")).toBe(200);
  });
});

describe("agregações", () => {
  const entries = buildReportEntries([
    ap({ amount: "R$ 500,00", paidAt: "05/01/2026", status: "Pago", supplier: "B" }),
    ap({ amount: "R$ 200,00", paidAt: "10/02/2026", status: "Pago", supplier: "A" }),
    ap({ amount: "R$ 300,00", paidAt: "12/02/2026", status: "Pago", supplier: "A" }),
  ], []);

  it("monta série mensal e ranking", () => {
    const series = monthlySeries(entries, new Date(2026, 0, 1), new Date(2026, 1, 28));
    expect(series.map((point) => point.pago)).toEqual([500, 500]);
    expect(Object.fromEntries(rankBy(entries, "party").map((item) => [item.label, item.value]))).toEqual({ A: 500, B: 500 });
  });

  it("calcula variação percentual", () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(0, 0)).toBe(0);
  });
});

describe("forecastBuckets", () => {
  it("separa contas em aberto por faixa de prazo, sem acumular", () => {
    const today = new Date(2026, 0, 1);
    const buckets = forecastBuckets([ap({ dueDate: "05/01/2026" }), ap({ dueDate: "20/01/2026", fixedExpenseId: "f" }), ap({ dueDate: "10/03/2026" }), ap({ dueDate: "05/01/2026", status: "Pago" })], today);
    const byLabel = Object.fromEntries(buckets.map((bucket) => [bucket.label, bucket]));
    expect(byLabel["Até 7 dias"].total).toBe(100);
    expect(byLabel["16 a 30 dias"]).toMatchObject({ count: 1, fixed: 100, total: 100 });
    expect(byLabel["3º mês"].total).toBe(100);
    expect(buckets.reduce((total, bucket) => total + bucket.total, 0)).toBe(300);
  });
});
