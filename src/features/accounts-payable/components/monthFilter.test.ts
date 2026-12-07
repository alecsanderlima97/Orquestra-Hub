import { describe, expect, it } from "vitest";
import { matchesMonthFilter, monthFilterAll, monthFilterThisMonth, monthFilterUpcoming, monthOptionsFromAccounts } from "./AccountsPayableFilters";

const now = new Date(2026, 10, 29); // 29/11/2026

describe("filtro de mês em Contas a pagar", () => {
  it("separa este mês, próximos meses e mês específico", () => {
    expect(matchesMonthFilter("10/11/2026", monthFilterThisMonth, now)).toBe(true);
    expect(matchesMonthFilter("10/12/2026", monthFilterThisMonth, now)).toBe(false);
    expect(matchesMonthFilter("10/12/2026", monthFilterUpcoming, now)).toBe(true);
    expect(matchesMonthFilter("05/01/2027", monthFilterUpcoming, now)).toBe(true);
    expect(matchesMonthFilter("10/10/2026", monthFilterUpcoming, now)).toBe(false);
    expect(matchesMonthFilter("10/12/2026", "Dezembro/2026", now)).toBe(true);
    expect(matchesMonthFilter("10/12/2026", monthFilterAll, now)).toBe(true);
  });

  it("filtra pelos próximos 7, 15 e 30 dias a partir de hoje", () => {
    expect(matchesMonthFilter("29/11/2026", "Próximos 7 dias", now)).toBe(true);
    expect(matchesMonthFilter("06/12/2026", "Próximos 7 dias", now)).toBe(true);
    expect(matchesMonthFilter("07/12/2026", "Próximos 7 dias", now)).toBe(false);
    expect(matchesMonthFilter("14/12/2026", "Próximos 15 dias", now)).toBe(true);
    expect(matchesMonthFilter("29/12/2026", "Próximos 30 dias", now)).toBe(true);
    expect(matchesMonthFilter("28/11/2026", "Próximos 30 dias", now)).toBe(false);
  });

  it("lista meses únicos em ordem cronológica", () => {
    expect(monthOptionsFromAccounts(["05/01/2027", "10/12/2026", "20/12/2026", "01/07/2026"])).toEqual(["Julho/2026", "Dezembro/2026", "Janeiro/2027"]);
  });
});
