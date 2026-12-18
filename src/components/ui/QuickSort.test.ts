import { describe, expect, it } from "vitest";
import { applyQuickSort } from "./QuickSort";

type Entry = { id: string; dueTime: number; amount: number };

const entries: Entry[] = [
  { id: "late", dueTime: new Date(2026, 11, 11).getTime(), amount: 100 },
  { id: "near", dueTime: new Date(2026, 11, 19).getTime(), amount: 300 },
  { id: "far", dueTime: new Date(2026, 11, 25).getTime(), amount: 200 },
];

describe("applyQuickSort", () => {
  it("ordena vencimentos em ordem cronológica, do mais próximo ao mais distante", () => {
    expect(applyQuickSort(entries, "near", (entry) => entry.dueTime, (entry) => entry.amount).map((entry) => entry.id)).toEqual(["late", "near", "far"]);
  });

  it("inverte a ordem cronológica quando solicitado", () => {
    expect(applyQuickSort(entries, "far", (entry) => entry.dueTime, (entry) => entry.amount).map((entry) => entry.id)).toEqual(["far", "near", "late"]);
  });

  it("mantém datas inválidas no final sem interromper a lista", () => {
    const withInvalidDate = [...entries, { id: "invalid", dueTime: Number.NaN, amount: 400 }];
    expect(applyQuickSort(withInvalidDate, "near", (entry) => entry.dueTime, (entry) => entry.amount).map((entry) => entry.id)).toEqual(["late", "near", "far", "invalid"]);
  });
});
