import { describe, expect, it } from "vitest";
import { projectFixedExpenseAccounts } from "./fixedExpenseProjection";

const expense = { active: true, alertDays: 3, amount: "R$ 4.000,00", category: "Prédio", dueDay: 31, id: "aluguel", name: "Aluguel", payee: "Imobiliária", store: "Loja" };

describe("projectFixedExpenseAccounts", () => {
  it("prevê os próximos meses, ajusta dia 31 e pula meses já gerados", () => {
    const today = new Date(2026, 10, 29); // 29/11/2026
    const existing = [{ amount: "R$ 4.000,00", dueDate: "31/12/2026", fixedExpenseId: "aluguel", id: "real", installment: "Mensal", referenceMonth: "2026-12", status: "Aberto", store: "Loja", supplier: "Imobiliária" }] as never[];
    const result = projectFixedExpenseAccounts([expense], existing, today, 3);
    expect(result.map((item) => item.dueDate)).toEqual(["31/01/2027", "28/02/2027"]);
    expect(result.every((item) => item.projected)).toBe(true);
  });

  it("não duplica conta já lançada sem mês de referência (pelo vencimento)", () => {
    const existing = [{ dueDate: "31/01/2027", fixedExpenseId: "aluguel", id: "antiga" }] as never[];
    const result = projectFixedExpenseAccounts([expense], existing, new Date(2026, 11, 15), 2);
    expect(result.map((item) => item.dueDate)).toEqual(["28/02/2027"]);
  });

  it("ignora despesas inativas", () => {
    expect(projectFixedExpenseAccounts([{ ...expense, active: false }], [], new Date(2026, 10, 1), 2)).toEqual([]);
  });
});
